<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Core\Logger;

/**
 * Seeds the database from world_data/ JSON (content is the source of truth).
 *
 * Primary source: world_data/zones/act1_zones.json, world_data/monsters/act1_monsters.json,
 *   world_data/npcs/act1_npcs.json, world_data/items/act1_items.json,
 *   world_data/skills/act1_skills.json.
 * Legacy source: world_data/templates/*.json (kept for backwards compat).
 *
 * Idempotent: all inserts use ON DUPLICATE KEY UPDATE.
 * Returns per-table upsert counts.
 */
final class Seeder
{
    public static function run(): array
    {
        return [
            'zones'             => self::seedZones(),
            'monster_templates' => self::seedMonsters(),
            'monster_spawns'    => self::seedSpawns(),
            'npc_templates'     => self::seedNpcs(),
            'item_templates'    => self::seedItems(),
            'skill_templates'   => self::seedSkills(),
        ];
    }

    // Public per-category entry points (used by SystemController / web installer).
    public static function runZones(): int    { return self::seedZones(); }
    public static function runMonsters(): int { return self::seedMonsters() + self::seedSpawns(); }
    public static function runNpcs(): int     { return self::seedNpcs(); }
    public static function runItems(): int    { return self::seedItems(); }
    public static function runSkills(): int   { return self::seedSkills(); }
    public static function runQuests(): int   { return self::seedQuests(); }

    /** Validate world: returns per-table row counts for integrity checking. */
    public static function validate(): array
    {
        $tables = ['zones', 'monster_templates', 'monster_spawns', 'npc_templates',
                   'item_templates', 'skill_templates', 'quests'];
        $out = [];
        foreach ($tables as $t) {
            $row = Database::fetch("SELECT COUNT(*) AS c FROM `$t`");
            $out[$t] = $row ? (int)$row['c'] : 0;
        }
        return $out;
    }

    // ─── Zones ──────────────────────────────────────────────────────────────────

    private static function seedZones(): int
    {
        $n = 0;

        // Act 1 canonical zones
        $act1 = ContentService::load('zones/act1_zones.json')['zones'] ?? [];
        foreach ($act1 as $z) {
            if (!is_array($z) || empty($z['id'])) continue;
            Database::run(
                'INSERT INTO zones (zone_key,name,region,level_min,level_max,width,height,is_active,data)
                 VALUES (?,?,?,?,?,?,?,1,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),region=VALUES(region),
                   level_min=VALUES(level_min),level_max=VALUES(level_max),data=VALUES(data)',
                [
                    $z['id'],
                    $z['name'] ?? $z['id'],
                    $z['region'] ?? ($z['theme'] ?? null),
                    (int)($z['level_min'] ?? $z['level_range']['min'] ?? 1),
                    (int)($z['level_max'] ?? $z['level_range']['max'] ?? 20),
                    ZoneRuntimeGenerator::ZONE_WIDTH,
                    ZoneRuntimeGenerator::ZONE_HEIGHT,
                    json_encode($z),
                ]
            );
            $n++;
        }

        // Legacy zone_definitions (kept for backwards compat; lower priority)
        $legacy = ContentService::load('zones/zone_definitions.json');
        $legacyZones = $legacy['zones'] ?? (is_array($legacy) ? $legacy : []);
        foreach ($legacyZones as $z) {
            if (!is_array($z) || empty($z['id'])) continue;
            // Skip if already seeded from act1
            $exists = Database::fetch('SELECT 1 FROM zones WHERE zone_key=? LIMIT 1', [$z['id']]);
            if ($exists) continue;
            Database::run(
                'INSERT INTO zones (zone_key,name,region,level_min,level_max,width,height,is_active,data)
                 VALUES (?,?,?,?,?,1000,1000,1,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name)',
                [
                    $z['id'], $z['name'] ?? $z['id'], $z['theme'] ?? null,
                    (int)($z['level_min'] ?? 1), (int)($z['level_max'] ?? 10),
                    json_encode($z),
                ]
            );
            $n++;
        }

        Logger::info("Seeder: zones={$n}");
        return $n;
    }

    // ─── Monsters ───────────────────────────────────────────────────────────────

    private static function seedMonsters(): int
    {
        $n = 0;

        // Act 1 canonical monsters
        $act1 = ContentService::load('monsters/act1_monsters.json')['monsters'] ?? [];
        foreach ($act1 as $m) {
            if (!is_array($m) || empty($m['id'])) continue;
            $n += self::upsertMonster([
                'id'          => $m['id'],
                'name'        => $m['name'] ?? $m['id'],
                'base_level'  => $m['level'] ?? 1,
                'base_hp'     => $m['hp_base'] ?? 30,
                'base_damage' => $m['damage_base'] ?? 5,
                'base_armor'  => $m['armor_base'] ?? 0,
                'resistances' => $m['resistances'] ?? [],
                'drops'       => self::act1Drops($m),
                'data'        => $m,
            ]);
        }

        // Legacy templates/monsters.json (theme-nested format)
        $root = ContentService::load('templates/monsters.json');
        foreach (self::flattenMonsters($root['monsters'] ?? $root) as $m) {
            if (!is_array($m) || empty($m['id'])) continue;
            $exists = Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key=? LIMIT 1', [$m['id']]);
            if ($exists) continue; // act1 file takes priority
            $drops = [];
            foreach (($m['drops'] ?? []) as $d) {
                if (!empty($d['item_id'])) {
                    $chance = (float)($d['chance'] ?? 10);
                    if ($chance > 1.0) $chance /= 100.0;
                    $drops[] = ['template_key' => $d['item_id'], 'chance' => round($chance, 4)];
                }
            }
            $n += self::upsertMonster([
                'id'          => $m['id'],
                'name'        => $m['name'] ?? $m['id'],
                'base_level'  => $m['base_level'] ?? 1,
                'base_hp'     => $m['base_hp'] ?? 30,
                'base_damage' => $m['base_damage'] ?? 5,
                'base_armor'  => $m['base_armor'] ?? 0,
                'resistances' => $m['resistances'] ?? [],
                'drops'       => $drops,
                'data'        => $m,
            ]);
        }

        Logger::info("Seeder: monster_templates={$n}");
        return $n;
    }

    private static function act1Drops(array $m): array
    {
        $drops = [];
        $dropDef = $m['drops'] ?? [];
        $itemChance = (float)($dropDef['item_chance'] ?? 0.05);
        if ($itemChance > 0) {
            $drops[] = ['template_key' => 'random_item', 'chance' => round($itemChance, 4)];
        }
        return $drops;
    }

    private static function upsertMonster(array $m): int
    {
        $level = (int)($m['base_level'] ?? 1);
        Database::run(
            'INSERT INTO monster_templates
               (monster_key,name,level,max_hp,damage,armor,resistances,xp_reward,gold_min,gold_max,loot_table,data)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE name=VALUES(name),level=VALUES(level),max_hp=VALUES(max_hp),
               damage=VALUES(damage),armor=VALUES(armor),resistances=VALUES(resistances),
               xp_reward=VALUES(xp_reward),gold_min=VALUES(gold_min),gold_max=VALUES(gold_max),
               loot_table=VALUES(loot_table),data=VALUES(data)',
            [
                $m['id'], $m['name'], $level,
                max(1, (int)$m['base_hp']),
                max(1, (int)$m['base_damage']),
                max(0, (int)$m['base_armor']),
                json_encode((object)($m['resistances'] ?? [])),
                $level * 12,
                $level,
                $level * 5,
                json_encode($m['drops']),
                json_encode(['ai_type' => $m['data']['behavior'] ?? $m['data']['ai_type'] ?? null]),
            ]
        );
        return 1;
    }

    private static function flattenMonsters($node): array
    {
        if (!is_array($node)) return [];
        if (isset($node['id'])) return [$node];
        $out = [];
        foreach ($node as $value) {
            if (is_array($value)) {
                $out = array_merge($out, self::flattenMonsters($value));
            }
        }
        return $out;
    }

    // ─── Spawns ─────────────────────────────────────────────────────────────────

    private static function seedSpawns(): int
    {
        // Delete only and rebuild only — ensures clean slate for deterministic positions
        Database::run('DELETE FROM monster_spawns');

        $valid = array_flip(
            array_column(Database::fetchAll('SELECT monster_key FROM monster_templates'), 'monster_key')
        );

        $n    = 0;
        $seed = 1;

        // Act 1 monsters: spawn them in their designated zone
        $act1 = ContentService::load('monsters/act1_monsters.json')['monsters'] ?? [];
        foreach ($act1 as $m) {
            $mk   = $m['id']  ?? null;
            $zone = $m['zone'] ?? null;
            if (!$mk || !$zone || !isset($valid[$mk])) continue;

            $isBoss  = in_array($m['type'] ?? '', ['boss', 'mini_boss'], true)
                    || ($m['rarity'] ?? '') === 'boss'
                    || str_contains(strtolower($m['name'] ?? ''), 'boss');
            $count   = $isBoss ? 1 : (int)($m['pack_size']['min'] ?? 1);
            $tpl     = Database::fetch('SELECT max_hp FROM monster_templates WHERE monster_key=?', [$mk]);
            $hp      = $tpl ? (int)$tpl['max_hp'] : (int)($m['hp_base'] ?? 30);
            $width   = ZoneRuntimeGenerator::ZONE_WIDTH;
            $height  = ZoneRuntimeGenerator::ZONE_HEIGHT;

            for ($i = 0; $i < $count; $i++) {
                $seed = ($seed * 48271 + 37) & 0x7fffffff;
                $x    = 200 + ($seed % ($width  - 400));
                $seed = ($seed * 48271 + 37) & 0x7fffffff;
                $y    = 200 + ($seed % ($height - 400));
                Database::run(
                    'INSERT INTO monster_spawns (zone_key,monster_key,spawn_group,pos_x,pos_y,current_hp,is_alive)
                     VALUES (?,?,?,?,?,?,1)',
                    [$zone, $mk, 'act1', $x, $y, $hp]
                );
                $n++;
            }
        }

        Logger::info("Seeder: monster_spawns={$n}");
        return $n;
    }

    // ─── NPCs ───────────────────────────────────────────────────────────────────

    private static function seedNpcs(): int
    {
        $n    = 0;
        $npcW = ZoneRuntimeGenerator::ZONE_WIDTH;
        $npcH = ZoneRuntimeGenerator::ZONE_HEIGHT;

        // Load zone spawn points for position placement
        $zones = ContentService::load('zones/act1_zones.json')['zones'] ?? [];
        $spawnMap = [];
        foreach ($zones as $z) {
            if (!empty($z['id'])) {
                $spawnMap[$z['id']] = [
                    'x' => (int)round((float)($z['spawn_x'] ?? 50) / 100 * $npcW),
                    'y' => (int)round((float)($z['spawn_y'] ?? 50) / 100 * $npcH),
                ];
            }
        }

        $act1 = ContentService::load('npcs/act1_npcs.json')['npcs'] ?? [];
        $zoneCounts = [];

        foreach ($act1 as $npc) {
            $key  = $npc['id']   ?? null;
            $zone = $npc['zone'] ?? null;
            if (!$key || !$zone) continue;

            $idx  = $zoneCounts[$zone] ?? 0;
            $zoneCounts[$zone] = $idx + 1;

            // Position relative to zone spawn point
            $cx   = $spawnMap[$zone]['x'] ?? ($npcW / 2);
            $cy   = $spawnMap[$zone]['y'] ?? ($npcH / 2);
            $col  = $idx % 4;
            $row  = (int)($idx / 4);
            $px   = max(64, min($npcW - 64, $cx + ($col - 1) * 140 + 70));
            $py   = max(64, min($npcH - 64, $cy + $row * 120 + 80));

            $services = $npc['services'] ?? [];
            $isShop   = in_array('vendor', $services, true)
                     || !empty(array_filter($services, fn($s) => str_contains((string)$s, 'vendor')));
            $shopKey  = $isShop ? ('shop_' . $key) : null;
            $dlgKey   = (!$isShop) ? ('dlg_' . $key) : null;

            Database::run(
                'INSERT INTO npc_templates (npc_key,name,zone_key,npc_type,level,faction_key,dialogue_key,shop_key,pos_x,pos_y,status,data_json)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),zone_key=VALUES(zone_key),npc_type=VALUES(npc_type),
                   pos_x=VALUES(pos_x),pos_y=VALUES(pos_y),data_json=VALUES(data_json)',
                [
                    $key,
                    $npc['name'] ?? $key,
                    $zone,
                    $npc['role'] ?? 'generic',
                    (int)($npc['level'] ?? 1),
                    $npc['faction'] ?? null,
                    $dlgKey,
                    $shopKey,
                    (int)$px,
                    (int)$py,
                    'published',
                    json_encode($npc),
                ]
            );
            $n++;
        }

        Logger::info("Seeder: npc_templates={$n}");
        return $n;
    }

    // ─── Items ──────────────────────────────────────────────────────────────────

    private static function seedItems(): int
    {
        $n = 0;

        // Act 1 items (weapons, armor, consumables, etc.)
        $act1 = ContentService::load('items/act1_items.json');
        foreach (['weapons', 'armor', 'offhands', 'accessories', 'consumables', 'quest_items', 'unique_items'] as $cat) {
            $items = $act1[$cat] ?? [];
            foreach ($items as $it) {
                if (!is_array($it) || empty($it['id'])) continue;
                $n += self::upsertItem($it, $cat);
            }
        }
        // crafting_materials as misc
        foreach ($act1['crafting_materials'] ?? [] as $it) {
            if (!is_array($it) || empty($it['id'])) continue;
            $n += self::upsertItem(array_merge($it, ['item_type' => 'material']), 'crafting_materials');
        }

        // Legacy templates/items.json (lower priority)
        $legacyItems = ContentService::load('templates/items.json')['items'] ?? [];
        foreach ($legacyItems as $it) {
            $key = $it['id'] ?? null;
            if (!$key) continue;
            $exists = Database::fetch('SELECT 1 FROM item_templates WHERE template_key=? LIMIT 1', [$key]);
            if ($exists) continue;
            $n += self::upsertItem($it, 'legacy');
        }

        Logger::info("Seeder: item_templates={$n}");
        return $n;
    }

    private static function upsertItem(array $it, string $cat): int
    {
        $key  = $it['id'] ?? null;
        if (!$key) return 0;

        $type  = match (true) {
            in_array($cat, ['weapons', 'offhands'], true)       => 'weapon',
            in_array($cat, ['armor'], true)                     => 'armor',
            in_array($cat, ['consumables'], true)               => 'consumable',
            in_array($cat, ['crafting_materials', 'material'], true) => 'material',
            in_array($cat, ['quest_items'], true)               => 'quest',
            str_contains(strtolower($it['item_type'] ?? ''), 'weapon') => 'weapon',
            str_contains(strtolower($it['item_type'] ?? ''), 'armor')  => 'armor',
            default => 'misc',
        };

        $slot   = self::inferSlot($it);
        $rarity = self::inferRarity($it);
        $stats  = self::inferStats($it);
        $value  = (int)($it['vendor_value'] ?? $it['gold_value'] ?? 0);
        $stack  = in_array($cat, ['consumables', 'crafting_materials', 'material'], true);
        $lvlReq = (int)($it['level_req'] ?? $it['item_level'] ?? 1);

        Database::run(
            'INSERT INTO item_templates
               (template_key,name,item_type,equip_slot,level_req,rarity,base_stats,vendor_value,stackable,max_stack)
             VALUES (?,?,?,?,?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE name=VALUES(name),item_type=VALUES(item_type),
               equip_slot=VALUES(equip_slot),level_req=VALUES(level_req),rarity=VALUES(rarity),
               base_stats=VALUES(base_stats),vendor_value=VALUES(vendor_value)',
            [$key, $it['name'] ?? $key, $type, $slot, $lvlReq, $rarity,
             json_encode($stats), $value, $stack ? 1 : 0, $stack ? 99 : 1]
        );
        return 1;
    }

    private static function inferSlot(array $it): ?string
    {
        $slot = strtolower($it['slot'] ?? $it['equip_slot'] ?? '');
        $base = strtolower($it['base_type'] ?? $it['type'] ?? '');
        if ($slot) return $slot;
        $slotMap = [
            'main_hand'=>'main_hand','off_hand'=>'off_hand','head'=>'head','helmet'=>'head',
            'chest'=>'chest','body'=>'chest','hands'=>'hands','gloves'=>'hands','feet'=>'feet',
            'boots'=>'feet','waist'=>'waist','belt'=>'waist','ring'=>'ring','amulet'=>'amulet',
            'shield'=>'off_hand','tome'=>'off_hand','quiver'=>'off_hand','focus'=>'off_hand',
            'sword'=>'main_hand','axe'=>'main_hand','staff'=>'main_hand','bow'=>'main_hand',
            'dagger'=>'main_hand','mace'=>'main_hand','spear'=>'main_hand',
        ];
        foreach ($slotMap as $k => $v) {
            if (str_contains($base, $k) || str_contains($slot, $k)) return $v;
        }
        return null;
    }

    private static function inferRarity(array $it): string
    {
        $r = strtolower($it['rarity'] ?? $it['quality'] ?? 'common');
        return match ($r) {
            'unique', 'legendary'                  => 'unique',
            'rare', 'yellow'                       => 'rare',
            'magic', 'blue', 'uncommon'            => 'magic',
            'epic', 'purple'                       => 'epic',
            default                                => 'common',
        };
    }

    private static function inferStats(array $it): array
    {
        $stats = [];
        if (isset($it['damage_min']) || isset($it['damage_max'])) {
            $min = (int)($it['damage_min'] ?? $it['damage_base'] ?? 0);
            $max = (int)($it['damage_max'] ?? $it['damage_base'] ?? 0);
            $stats['damage'] = (int)round(($min + $max) / 2) ?: $min ?: $max;
        }
        if (isset($it['armor']) || isset($it['armor_base'])) {
            $stats['armor'] = (int)($it['armor'] ?? $it['armor_base'] ?? 0);
        }
        foreach (['strength','dexterity','intelligence','vitality',
                  'life','mana','resist_fire','resist_cold','resist_lightning'] as $stat) {
            if (isset($it[$stat])) $stats[$stat] = (int)$it[$stat];
        }
        // restore from consumable fields
        if (isset($it['hp_restore']))   $stats['hp_restore']   = (int)$it['hp_restore'];
        if (isset($it['mana_restore'])) $stats['mana_restore'] = (int)$it['mana_restore'];
        return $stats;
    }

    // ─── Skills ─────────────────────────────────────────────────────────────────

    private static function seedSkills(): int
    {
        $n = 0;

        $act1 = ContentService::load('skills/act1_skills.json');
        $allSkills = [];
        foreach (['warrior','mage','rogue','embermoor','frostweave','veilsong','shared','utility'] as $cat) {
            foreach (($act1[$cat] ?? []) as $sk) {
                if (!empty($sk['id'])) $allSkills[] = array_merge($sk, ['_cat' => $cat]);
            }
        }
        // Also try flat 'skills' array
        foreach ($act1['skills'] ?? [] as $sk) {
            if (!empty($sk['id'])) $allSkills[] = $sk;
        }

        foreach ($allSkills as $s) {
            $key = $s['id'] ?? null;
            if (!$key) continue;
            $cat = $s['_cat'] ?? null;
            $classKey = match (true) {
                in_array($cat, ['warrior','mage','rogue'], true)                          => $cat,
                in_array($cat, ['embermoor','frostweave','veilsong'], true)               => null, // aspect skills
                default => null,
            };
            Database::run(
                'INSERT INTO skill_templates (skill_key,name,skill_type,class_key,data)
                 VALUES (?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),skill_type=VALUES(skill_type),
                   class_key=VALUES(class_key),data=VALUES(data)',
                [$key, $s['name'] ?? $key, $s['type'] ?? 'active', $classKey, json_encode($s)]
            );
            $n++;
        }

        // Legacy templates/skills.json
        foreach (ContentService::load('templates/skills.json')['skills'] ?? [] as $s) {
            $key = $s['id'] ?? null;
            if (!$key) continue;
            $exists = Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key=? LIMIT 1', [$key]);
            if ($exists) continue;
            Database::run(
                'INSERT INTO skill_templates (skill_key,name,skill_type,class_key,data)
                 VALUES (?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name)',
                [$key, $s['name'] ?? $key, $s['type'] ?? 'active', $s['class'] ?? null, json_encode($s)]
            );
            $n++;
        }

        Logger::info("Seeder: skill_templates={$n}");
        return $n;
    }

    private static function seedQuests(): int
    {
        $n = 0;
        $data = ContentService::load('quests/act1_quests.json');
        foreach ($data['quests'] ?? [] as $q) {
            $key = $q['id'] ?? null;
            if (!$key) continue;
            Database::run(
                'INSERT INTO quests
                 (quest_key, chain_key, chain_order, name, description, level_min,
                  giver_npc_key, turn_in_npc_key, status, data_json)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                   name=VALUES(name), description=VALUES(description),
                   level_min=VALUES(level_min), giver_npc_key=VALUES(giver_npc_key),
                   data_json=VALUES(data_json)',
                [
                    $key,
                    $q['lore_tag'] ?? $q['category'] ?? 'act1_main',
                    (int)($q['chain_order'] ?? 0),
                    $q['name'] ?? $key,
                    $q['summary'] ?? $q['description'] ?? null,
                    (int)($q['level_req'] ?? 1),
                    $q['giver'] ?? $q['giver_npc'] ?? null,
                    $q['turn_in'] ?? $q['giver'] ?? null,
                    'published',
                    json_encode($q),
                ]
            );
            $n++;
        }
        Logger::info("Seeder: quests={$n}");
        return $n;
    }

    private static function equipSlot(string $class, string $base): ?string
    {
        if ($class === 'weapon') {
            return in_array($base, ['shield', 'buckler'], true) ? 'off_hand' : 'main_hand';
        }
        if ($class === 'armor') {
            return match ($base) {
                'helmet','helm','cap' => 'head',
                'body_armor','chest','robe','tunic' => 'chest',
                'gloves','gauntlets' => 'hands',
                'boots','greaves'    => 'feet',
                'belt','girdle'      => 'waist',
                'shield'             => 'off_hand',
                default              => 'chest',
            };
        }
        return match ($base) {
            'ring'            => 'ring',
            'amulet','necklace' => 'amulet',
            default           => null,
        };
    }
}
