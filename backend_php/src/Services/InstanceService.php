<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\InstanceRepository;
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\PartyRepository;

/**
 * Instance lifecycle: creation, monster population, boss definition,
 * combat resolution within an instance, reward distribution, and cleanup.
 *
 * Each instance is a private copy of a dungeon zone seeded with monsters
 * from world_data/dungeons/ or world_data/templates/monsters.json.
 * Players inside an instance interact with instance_spawns not monster_spawns.
 *
 * Instance types:
 *   dungeon  — group or solo, has boss at end
 *   boss     — single boss encounter, shorter lifetime
 *   party    — general party instance (sub-zone area)
 */
final class InstanceService
{
    private const LIFETIME_DUNGEON = 7200;  // 2 hours
    private const LIFETIME_BOSS    = 1800;  // 30 minutes
    private const LIFETIME_PARTY   = 3600;  // 1 hour

    private const DUNGEON_ZONES = [
        'crystal_caverns', 'haunted_manor', 'sunken_temple', 'the_void_rift',
    ];

    private const BOSS_MONSTERS = [
        'crystal_caverns' => 'cave_troll_king',
        'haunted_manor'   => 'shade_lord',
        'sunken_temple'   => 'sea_serpent_elder',
        'the_void_rift'   => 'void_sentinel',
        'whispering_woods'=> 'ancient_treant',
    ];

    /**
     * Create (or return existing) an instance for the given party and zone.
     * Populates instance_spawns from world_data monster tables.
     *
     * @return array ['ok'=>bool, 'instance'=>array|null, 'error'=>string|null]
     */
    public static function enter(int $characterId, string $zoneKey, ?int $partyId,
                                 string $type = 'dungeon'): array
    {
        // Verify the zone is valid for instances
        if (!self::isInstanceZone($zoneKey) && $type === 'dungeon') {
            return self::err('not_instance_zone', "Zone '$zoneKey' is not an instanced zone");
        }

        // Check for existing active instance for this party+zone
        if ($partyId) {
            $existing = InstanceRepository::findPartyInstance($partyId, $zoneKey);
            if ($existing) {
                $spawns = InstanceRepository::aliveSpawns((int)$existing['id']);
                return ['ok' => true, 'instance' => $existing, 'spawns' => $spawns, 'reused' => true];
            }
        }

        // Create new instance
        $lifetime = match ($type) {
            'boss'  => self::LIFETIME_BOSS,
            'party' => self::LIFETIME_PARTY,
            default => self::LIFETIME_DUNGEON,
        };

        $instanceId = Database::transaction(static function () use ($zoneKey, $type, $partyId, $lifetime) {
            $id = InstanceRepository::create($zoneKey, $type, $partyId, $lifetime);
            self::populate($id, $zoneKey);
            return $id;
        });

        $instance = InstanceRepository::find($instanceId);
        $spawns   = InstanceRepository::aliveSpawns($instanceId);

        return ['ok' => true, 'instance' => $instance, 'spawns' => $spawns, 'reused' => false];
    }

    /**
     * Attack an instance spawn. Server-authoritative combat resolution.
     * Returns the full combat round result including monster counter-attack.
     */
    public static function attack(array $char, int $instanceId, int $spawnId,
                                  ?int $skillId = null): array
    {
        $instance = InstanceRepository::findActive($instanceId);
        if (!$instance) {
            return self::err('instance_not_found', 'Instance not found or expired');
        }

        $spawn = InstanceRepository::spawn($spawnId);
        if (!$spawn || (int)$spawn['instance_id'] !== $instanceId) {
            return self::err('spawn_not_found', 'Spawn not found in this instance');
        }
        if (!(int)$spawn['is_alive']) {
            return self::err('target_dead', 'Target is already dead');
        }

        $equipment = ItemRepository::equipment((int)$char['id']);
        $attacker  = CharacterService::combatStats($char, $equipment);

        // Player hits monster
        $hit = CombatService::resolveAttack(
            $attacker,
            ['armor' => (int)$spawn['armor'], 'hp' => (int)$spawn['current_hp'],
             'resistances' => self::decode($spawn['resistances'])],
            []
        );

        $result = [
            'player_attack' => [
                'damage'     => $hit['damage'],
                'crit'       => $hit['crit'],
                'monster_hp' => $hit['defender_hp'],
            ],
        ];

        // Add threat
        MonsterAIService::addThreat($spawnId, (int)$char['id'], $hit['damage'], true);

        if ($hit['killed']) {
            $result['kill'] = self::handleKill($char, $spawn, $instance);
            return ['ok' => true, 'result' => $result];
        }

        // Monster survives — counter-attack
        InstanceRepository::damageSpawn($spawnId, $hit['defender_hp']);

        $isBoss = (bool)$spawn['is_boss'];
        $bossBonus = $isBoss ? 1.5 : 1.0;
        $counter = CombatService::resolveAttack(
            ['damage' => (int)round($spawn['damage'] * $bossBonus),
             'strength' => (int)$spawn['level'] * 2, 'dexterity' => 0],
            ['armor' => $attacker['armor'], 'hp' => (int)$char['hp'],
             'resistances' => $attacker['resistances']],
            []
        );
        $newHp  = $counter['defender_hp'];
        $fields = ['hp' => $newHp];
        $died   = $newHp <= 0;
        if ($died) {
            $fields['is_dead'] = 1;
        }
        CharacterRepository::save((int)$char['id'], $fields);

        $result['monster_attack'] = [
            'damage'      => $counter['damage'],
            'crit'        => $counter['crit'],
            'player_hp'   => $newHp,
            'player_died' => $died,
            'is_boss'     => $isBoss,
        ];
        return ['ok' => true, 'result' => $result];
    }

    /** Expire an instance immediately (admin or cleanup). */
    public static function expire(int $instanceId, ?int $actorId = null): array
    {
        InstanceRepository::expire($instanceId);
        return ['ok' => true, 'expired' => $instanceId];
    }

    /** Clean up all expired instances. Returns count cleaned. */
    public static function cleanExpired(): int
    {
        return InstanceRepository::cleanExpired();
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private static function isInstanceZone(string $zoneKey): bool
    {
        return in_array($zoneKey, self::DUNGEON_ZONES, true);
    }

    private static function populate(int $instanceId, string $zoneKey): void
    {
        // Load monsters from world_data/dungeons/dungeon_definitions.json, filter by zone_key
        $allDungeons = ContentService::load('dungeons/dungeon_definitions.json');
        $dungeons    = $allDungeons['dungeons'] ?? $allDungeons;
        $dungeon     = null;
        foreach ((array)$dungeons as $d) {
            if (($d['zone_key'] ?? $d['id'] ?? null) === $zoneKey) {
                $dungeon = $d;
                break;
            }
        }
        if ($dungeon && !empty($dungeon['spawns'])) {
            foreach ($dungeon['spawns'] as $s) {
                $isBoss = (bool)($s['is_boss'] ?? false);
                $tpl    = ContentService::monsterTemplate($s['monster_key'] ?? '');
                if (!$tpl) {
                    continue;
                }
                $hp = (int)($tpl['max_hp'] ?? 30);
                if ($isBoss) {
                    $hp = (int)($hp * 3); // boss triple HP
                }
                InstanceRepository::createSpawn(
                    $instanceId, $s['monster_key'],
                    (int)($s['pos_x'] ?? 0), (int)($s['pos_y'] ?? 0),
                    $hp, $isBoss
                );
            }
        } else {
            // Fallback: populate from DB monster_templates matching zone level
            self::populateFromTemplates($instanceId, $zoneKey);
        }

        // Always ensure a boss exists
        self::ensureBoss($instanceId, $zoneKey);
    }

    private static function populateFromTemplates(int $instanceId, string $zoneKey): void
    {
        $zone = \Aethermoor\Core\Database::fetch(
            'SELECT level_min, level_max FROM zones WHERE zone_key = ? LIMIT 1',
            [$zoneKey]
        );
        $minLvl = $zone ? (int)$zone['level_min'] : 1;
        $maxLvl = $zone ? (int)$zone['level_max'] : 5;

        $templates = \Aethermoor\Core\Database::fetchAll(
            'SELECT monster_key, max_hp FROM monster_templates WHERE level BETWEEN ? AND ? ORDER BY RAND() LIMIT 8',
            [$minLvl, $maxLvl]
        );
        foreach ($templates as $i => $t) {
            $x = 100 + ($i % 4) * 150;
            $y = 100 + (int)($i / 4) * 150;
            InstanceRepository::createSpawn($instanceId, $t['monster_key'], $x, $y, (int)$t['max_hp']);
        }
    }

    private static function ensureBoss(int $instanceId, string $zoneKey): void
    {
        // Check if a boss spawn already exists
        if (InstanceRepository::bossAlive($instanceId)) {
            return;
        }
        // Prefer named boss, but verify it exists in monster_templates first
        $preferred = self::BOSS_MONSTERS[$zoneKey] ?? null;
        $tpl = null;
        if ($preferred) {
            $tpl = \Aethermoor\Core\Database::fetch(
                'SELECT monster_key, max_hp FROM monster_templates WHERE monster_key = ? LIMIT 1',
                [$preferred]
            );
        }
        if (!$tpl) {
            // Fall back to highest-level monster template
            $tpl = \Aethermoor\Core\Database::fetch(
                'SELECT monster_key, max_hp FROM monster_templates ORDER BY level DESC LIMIT 1'
            );
        }
        if ($tpl) {
            $hp = (int)round((int)$tpl['max_hp'] * 3);
            InstanceRepository::createSpawn($instanceId, $tpl['monster_key'], 500, 500, $hp, true);
        }
    }

    private static function handleKill(array $char, array $spawn, array $instance): array
    {
        return Database::transaction(function () use ($char, $spawn, $instance) {
            InstanceRepository::killSpawn((int)$spawn['id']);

            $isBoss = (bool)$spawn['is_boss'];
            $xpMult = $isBoss ? 5.0 : 1.0;
            $reward = CombatService::killReward($spawn);
            $xp     = (int)round($reward['xp'] * $xpMult);
            $gold   = $isBoss ? (int)round($reward['gold'] * 5) : $reward['gold'];

            $progress = CharacterService::grantExperience($char, $xp);
            $fields   = $progress['fields'];
            $fields['gold'] = (int)$char['gold'] + $gold;
            CharacterRepository::save((int)$char['id'], $fields);

            // Loot — use full LootEngine
            $lootTable = self::decode($spawn['loot_table']);
            $specs     = LootEngine::rollDrops($lootTable, (int)$char['level'],
                                               0, (int)$char['id']);
            // Boss: guaranteed extra drop
            if ($isBoss) {
                $specs[] = [
                    'template_key' => self::bossGuaranteedDrop($spawn['monster_key'] ?? ''),
                    'rarity'       => 'rare',
                    'rolled_stats' => [],
                ];
            }
            $looted = LootEngine::createAndGrant($specs, (int)$char['id']);

            // Mark boss killed on instance
            if ($isBoss) {
                InstanceRepository::markBossKilled((int)$instance['id']);
            }

            return [
                'monster'      => $spawn['name'],
                'is_boss'      => $isBoss,
                'xp_gained'    => $xp,
                'gold_gained'  => $gold,
                'levels_gained'=> $progress['levels_gained'],
                'new_level'    => $fields['level'],
                'loot'         => $looted,
            ];
        });
    }

    private static function bossGuaranteedDrop(string $monsterKey): string
    {
        // Map boss to a guaranteed item; falls back to first item template in DB
        $map = [
            'cave_troll_king'   => 'hammer_war',
            'shade_lord'        => 'robe_dark',
            'sea_serpent_elder' => 'staff_coral',
            'void_sentinel'     => 'ring_void',
            'ancient_treant'    => 'amulet_grove',
        ];
        $key = $map[$monsterKey] ?? null;
        if ($key) {
            $row = \Aethermoor\Core\Database::fetch(
                'SELECT template_key FROM item_templates WHERE template_key = ? LIMIT 1', [$key]
            );
            if ($row) {
                return $row['template_key'];
            }
        }
        // Fall back to first item with an equip slot
        $row = \Aethermoor\Core\Database::fetch(
            'SELECT template_key FROM item_templates WHERE equip_slot IS NOT NULL LIMIT 1'
        );
        return $row ? $row['template_key'] : 'sword_iron';
    }

    private static function decode($json): array
    {
        if (is_array($json)) {
            return $json;
        }
        if (is_string($json) && $json !== '') {
            $d = json_decode($json, true);
            return is_array($d) ? $d : [];
        }
        return [];
    }

    private static function err(string $code, string $message): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $message];
    }
}
