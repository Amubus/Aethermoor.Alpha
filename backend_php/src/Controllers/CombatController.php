<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\WorldRepository;
use Aethermoor\Services\CharacterService;
use Aethermoor\Services\CombatService;
use Aethermoor\Services\LootEngine;
use Aethermoor\Services\MonsterAIService;

final class CombatController
{
    /**
     * POST /api/combat/attack {character_id, spawn_id}
     * Server resolves one attack round vs a monster spawn: damage, possible kill,
     * XP/gold/loot, and a monster counter-attack. Fully server-authoritative.
     */
    public function attack(Request $req, ?array $auth = null): void
    {
        $char = CharacterRepository::findOwned(
            (int)$req->input('character_id'), (int)$auth['account_id']
        );
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        if ((int)$char['is_dead'] === 1) {
            Response::error('character_dead', 'You are dead — respawn first', 409);
        }

        $spawn = WorldRepository::spawn((int)$req->input('spawn_id'));
        if (!$spawn || (int)$spawn['is_alive'] !== 1) {
            Response::error('invalid_target', 'Target is not available', 409);
        }
        if ($spawn['zone_key'] !== $char['zone_key']) {
            Response::error('wrong_zone', 'Target is not in your zone', 409);
        }

        $equipment = ItemRepository::equipment((int)$char['id']);
        $attacker = CharacterService::combatStats($char, $equipment);

        // --- Player hits monster ---
        $hit = CombatService::resolveAttack(
            $attacker,
            ['armor' => (int)$spawn['armor'], 'hp' => (int)$spawn['current_hp'],
             'resistances' => self::decode($spawn['resistances'])],
            []
        );

        $result = [
            'player_attack' => [
                'damage' => $hit['damage'],
                'crit' => $hit['crit'],
                'monster_hp' => $hit['defender_hp'],
            ],
        ];

        // Record threat for the hit
        MonsterAIService::addThreat((int)$spawn['id'], (int)$char['id'], $hit['damage']);

        if ($hit['killed']) {
            $result['kill'] = $this->handleKill($char, $spawn, $req);
            Response::ok($result);
        }

        // Monster survives -> applies its damage, then monster counter-attacks.
        WorldRepository::damageSpawn((int)$spawn['id'], $hit['defender_hp']);

        $counter = CombatService::resolveAttack(
            ['damage' => (int)$spawn['damage'], 'strength' => (int)$spawn['level'] * 2, 'dexterity' => 0],
            ['armor' => $attacker['armor'], 'hp' => (int)$char['hp'], 'resistances' => $attacker['resistances']],
            []
        );
        $newHp = $counter['defender_hp'];
        $fields = ['hp' => $newHp];
        $died = $newHp <= 0;
        if ($died) {
            $fields['is_dead'] = 1;
        }
        CharacterRepository::save((int)$char['id'], $fields);

        $result['monster_attack'] = [
            'damage' => $counter['damage'],
            'crit' => $counter['crit'],
            'player_hp' => $newHp,
            'player_died' => $died,
        ];
        Response::ok($result);
    }

    /** POST /api/combat/respawn {character_id} -> revive at full hp in town. */
    public function respawn(Request $req, ?array $auth = null): void
    {
        $char = CharacterRepository::findOwned((int)$req->input('character_id'), (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        CharacterRepository::save((int)$char['id'], [
            'is_dead'  => 0,
            'hp'       => (int)$char['max_hp'],
            'mana'     => (int)$char['max_mana'],
            'zone_key' => 'ashfall_crossing',
            'pos_x'    => 1024,
            'pos_y'    => 1024,
        ]);
        Response::ok([
            'respawned' => true,
            'hp'        => (int)$char['max_hp'],
            'position'  => ['x' => 1024, 'y' => 1024],
            'zone'      => 'ashfall_crossing',
        ]);
    }

    /** Apply kill rewards atomically: XP (+level ups), gold, loot into bag. */
    private function handleKill(array $char, array $spawn, Request $req): array
    {
        return Database::transaction(function () use ($char, $spawn) {
            WorldRepository::killSpawn((int)$spawn['id'], 60);

            $reward = CombatService::killReward($spawn);
            $progress = CharacterService::grantExperience($char, $reward['xp']);
            $fields = $progress['fields'];
            $fields['gold'] = (int)$char['gold'] + $reward['gold'];
            CharacterRepository::save((int)$char['id'], $fields);

            // Loot — use full LootEngine with rarity + affixes
            $lootTable = self::decode($spawn['loot_table']);
            $specs  = LootEngine::rollDrops($lootTable, (int)$char['level']);
            $looted = LootEngine::createAndGrant($specs, (int)$char['id']);

            return [
                'monster' => $spawn['name'],
                'xp_gained' => $reward['xp'],
                'gold_gained' => $reward['gold'],
                'levels_gained' => $progress['levels_gained'],
                'new_level' => $fields['level'],
                'loot' => $looted,
            ];
        });
    }

    private static function decode($json): array
    {
        if (is_array($json)) return $json;
        if (is_string($json) && $json !== '') {
            $d = json_decode($json, true);
            return is_array($d) ? $d : [];
        }
        return [];
    }
}
