<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/**
 * Seeds the database from world_data/ JSON (content is the source of truth).
 * Idempotent: templates use upsert; spawns are rebuilt. Returns per-table counts.
 * No content is invented here — every row derives from world_data files.
 */
final class Seeder
{
    public static function run(): array
    {
        return [
            'item_templates'    => self::seedItems(),
            'zones'             => self::seedZones(),
            'monster_templates' => self::seedMonsters(),
            'skill_templates'   => self::seedSkills(),
            'monster_spawns'    => self::seedSpawns(),
        ];
    }

    // ---- Items: world_data/templates/items.json ----
    private static function seedItems(): int
    {
        $items = ContentService::load('templates/items.json')['items'] ?? [];
        $n = 0;
        foreach ($items as $it) {
            $key = $it['id'] ?? null;
            if (!$key) continue;
            $class = strtolower($it['item_class'] ?? 'misc');
            $base = strtolower($it['base_type'] ?? '');
            $type = in_array($class, ['weapon', 'armor', 'consumable'], true) ? $class : 'misc';
            $slot = self::equipSlot($class, $base);
            $stats = self::statsFromMods($it['implicit_mods'] ?? []);
            Database::run(
                'INSERT INTO item_templates
                   (template_key,name,item_type,equip_slot,level_req,rarity,base_stats,vendor_value,stackable,max_stack)
                 VALUES (?,?,?,?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),item_type=VALUES(item_type),
                   equip_slot=VALUES(equip_slot),level_req=VALUES(level_req),rarity=VALUES(rarity),
                   base_stats=VALUES(base_stats),vendor_value=VALUES(vendor_value),
                   stackable=VALUES(stackable),max_stack=VALUES(max_stack)',
                [
                    $key, $it['name'] ?? $key, $type, $slot,
                    (int)($it['required_level'] ?? 1),
                    !empty($it['is_unique']) ? 'unique' : 'common',
                    json_encode($stats),
                    (int)($it['vendor_price'] ?? 0),
                    (int)($it['stack_size'] ?? 1) > 1 ? 1 : 0,
                    max(1, (int)($it['stack_size'] ?? 1)),
                ]
            );
            $n++;
        }
        return $n;
    }

    private static function equipSlot(string $class, string $base): ?string
    {
        if ($class === 'weapon') {
            return in_array($base, ['shield', 'buckler'], true) ? 'off_hand' : 'main_hand';
        }
        if ($class === 'armor') {
            $map = [
                'helmet' => 'head', 'helm' => 'head', 'cap' => 'head',
                'body_armor' => 'chest', 'chest' => 'chest', 'robe' => 'chest',
                'gloves' => 'hands', 'boots' => 'feet', 'belt' => 'waist',
                'shield' => 'off_hand',
            ];
            return $map[$base] ?? 'chest';
        }
        if (in_array($base, ['ring'], true)) return 'ring';
        if (in_array($base, ['amulet', 'necklace'], true)) return 'amulet';
        return null; // not equippable
    }

    private static function statsFromMods(array $mods): array
    {
        $dmgMin = $dmgMax = 0;
        $stats = [];
        foreach ($mods as $m) {
            $stat = strtolower($m['stat'] ?? '');
            $val = (float)($m['value'] ?? 0);
            switch (true) {
                case $stat === 'physical_damage_min': $dmgMin = $val; break;
                case $stat === 'physical_damage_max': $dmgMax = $val; break;
                case in_array($stat, ['armour', 'armor', 'base_armor'], true):
                    $stats['armor'] = (int)($stats['armor'] ?? 0) + (int)$val; break;
                case in_array($stat, ['strength', 'str'], true):
                    $stats['strength'] = (int)($stats['strength'] ?? 0) + (int)$val; break;
                case in_array($stat, ['dexterity', 'dex'], true):
                    $stats['dexterity'] = (int)($stats['dexterity'] ?? 0) + (int)$val; break;
                case str_starts_with($stat, 'resist_'):
                    $stats[$stat] = (int)($stats[$stat] ?? 0) + (int)$val; break;
            }
        }
        if ($dmgMin || $dmgMax) {
            $stats['damage'] = (int)round(($dmgMin + $dmgMax) / 2) ?: (int)max($dmgMin, $dmgMax);
        }
        return $stats;
    }

    // ---- Zones: world_data/zones/zone_definitions.json ----
    private static function seedZones(): int
    {
        $zones = ContentService::load('zones/zone_definitions.json')['zones']
              ?? ContentService::load('zones/zone_definitions.json');
        if (!is_array($zones)) return 0;
        $n = 0;
        foreach ($zones as $z) {
            if (!is_array($z) || empty($z['id'])) continue;
            Database::run(
                'INSERT INTO zones (zone_key,name,region,level_min,level_max,width,height,is_active,data)
                 VALUES (?,?,?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),region=VALUES(region),
                   level_min=VALUES(level_min),level_max=VALUES(level_max),data=VALUES(data)',
                [
                    $z['id'], $z['name'] ?? $z['id'], $z['theme'] ?? null,
                    (int)($z['level_min'] ?? 1), (int)($z['level_max'] ?? 10),
                    1000, 1000, 1, json_encode($z),
                ]
            );
            $n++;
        }
        return $n;
    }

    // ---- Monsters: world_data/templates/monsters.json ----
    // The "monsters" node is nested theme->list (e.g. {"forest":[...],"desert":[...]}),
    // and may also appear as a flat list; flatten both into a single list of monsters.
    private static function flattenMonsters($node): array
    {
        $out = [];
        if (!is_array($node)) {
            return $out;
        }
        // A monster object (has an id) — take it directly.
        if (isset($node['id'])) {
            return [$node];
        }
        foreach ($node as $value) {
            if (is_array($value)) {
                $out = array_merge($out, self::flattenMonsters($value));
            }
        }
        return $out;
    }

    private static function seedMonsters(): int
    {
        $root = ContentService::load('templates/monsters.json');
        $monsters = self::flattenMonsters($root['monsters'] ?? $root);
        $n = 0;
        foreach ($monsters as $m) {
            if (!is_array($m) || empty($m['id'])) continue;
            $level = (int)($m['base_level'] ?? 1);
            $drops = [];
            foreach (($m['drops'] ?? []) as $d) {
                // Source chances are percentages (0-100); LootService wants 0..1.
                if (!empty($d['item_id'])) {
                    $chance = (float)($d['chance'] ?? 10);
                    if ($chance > 1.0) { $chance /= 100.0; }
                    $drops[] = ['template_key' => $d['item_id'], 'chance' => round($chance, 4)];
                }
            }
            Database::run(
                'INSERT INTO monster_templates
                   (monster_key,name,level,max_hp,damage,armor,resistances,xp_reward,gold_min,gold_max,loot_table,data)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),level=VALUES(level),max_hp=VALUES(max_hp),
                   damage=VALUES(damage),armor=VALUES(armor),resistances=VALUES(resistances),
                   xp_reward=VALUES(xp_reward),gold_min=VALUES(gold_min),gold_max=VALUES(gold_max),
                   loot_table=VALUES(loot_table),data=VALUES(data)',
                [
                    $m['id'], $m['name'] ?? $m['id'], $level,
                    (int)($m['base_hp'] ?? 30), (int)($m['base_damage'] ?? 5), (int)($m['base_armor'] ?? 0),
                    json_encode($m['resistances'] ?? new \stdClass()),
                    $level * 12, $level, $level * 5,
                    json_encode($drops), json_encode(['ai_type' => $m['ai_type'] ?? null]),
                ]
            );
            $n++;
        }
        return $n;
    }

    // ---- Skills: world_data/templates/skills.json ----
    private static function seedSkills(): int
    {
        $skills = ContentService::load('templates/skills.json')['skills'] ?? [];
        $n = 0;
        foreach ($skills as $s) {
            $key = $s['id'] ?? null;
            if (!$key) continue;
            Database::run(
                'INSERT INTO skill_templates (skill_key,name,skill_type,class_key,data)
                 VALUES (?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE name=VALUES(name),skill_type=VALUES(skill_type),
                   class_key=VALUES(class_key),data=VALUES(data)',
                [$key, $s['name'] ?? $key, $s['type'] ?? 'active', $s['class'] ?? null, json_encode($s)]
            );
            $n++;
        }
        return $n;
    }

    // ---- Spawns: world_data/monsters/<zone>.json spawn_groups ----
    private static function seedSpawns(): int
    {
        Database::run('DELETE FROM monster_spawns');
        // Known monster templates (for FK safety).
        $valid = array_column(Database::fetchAll('SELECT monster_key FROM monster_templates'), 'monster_key');
        $valid = array_flip($valid);

        $files = ['monsters/forest.json', 'monsters/desert.json', 'monsters/swamp.json',
                  'monsters/mountain.json', 'monsters/ocean.json', 'monsters/undead.json',
                  'monsters/arcane.json', 'monsters/demonic.json', 'monsters/void.json',
                  'monsters/labyrinth.json'];
        $n = 0;
        foreach ($files as $f) {
            $data = ContentService::load($f);
            $zone = $data['zone_id'] ?? null;
            if (!$zone) continue;
            $seed = 1;
            foreach (($data['spawn_groups'] ?? []) as $g) {
                foreach (($g['monsters'] ?? []) as $entry) {
                    $mk = $entry['monster_id'] ?? null;
                    if (!$mk || !isset($valid[$mk])) continue;
                    $count = max(1, (int)($entry['min_count'] ?? 1));
                    $tpl = Database::fetch('SELECT max_hp FROM monster_templates WHERE monster_key=?', [$mk]);
                    $hp = $tpl ? (int)$tpl['max_hp'] : 30;
                    for ($i = 0; $i < $count; $i++) {
                        // Deterministic spread of positions within the zone.
                        $seed = ($seed * 48271) % 0x7fffffff;
                        $x = 100 + ($seed % 800);
                        $seed = ($seed * 48271) % 0x7fffffff;
                        $y = 100 + ($seed % 800);
                        Database::run(
                            'INSERT INTO monster_spawns (zone_key,monster_key,spawn_group,pos_x,pos_y,current_hp,is_alive)
                             VALUES (?,?,?,?,?,?,1)',
                            [$zone, $mk, $g['group_id'] ?? null, $x, $y, $hp]
                        );
                        $n++;
                    }
                }
            }
        }
        return $n;
    }
}
