<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\ItemRepository;

/**
 * Full itemization loot engine extending LootService:
 *
 * Rarity tiers:     Normal → Magic → Rare → Epic → Legendary → Set / Unique
 * Affix system:     prefixes + suffixes from world_data pools; stored in items.rolled_stats
 * Smart loot:       item level scales toward character level
 * Unique detection: checks the unique_items list in world_data (via ContentService)
 *
 * Drop table entry format (in monster_templates.loot_table JSON):
 *   [{"template_key":"sword_iron","chance":0.25,"min_ilvl":1,"max_ilvl":20}, ...]
 *
 * Affix pool format (from world_data/items/item_system_expanded.json):
 *   {"affix_pools": {"weapon": [{"id":"prefix_sharp","type":"prefix","stat":"physical_damage","min":3,"max":5,"tier":1,"weight":100}]}}
 * Rarity tier format:
 *   {"rarity_tiers": {"magic": {"min_affixes":1,"max_affixes":2,"weight":40}, ...}}
 */
final class LootEngine
{
    /** Rarity weight table (out of 1000). Scaled by item level and magic find. */
    private const BASE_WEIGHTS = [
        'normal'    => 620,
        'magic'     => 280,
        'rare'      => 75,
        'epic'      => 18,
        'legendary' => 5,
        'unique'    => 2,
    ];

    /** Affix count ranges per rarity. */
    private const AFFIX_COUNTS = [
        'normal'    => [0, 0],
        'magic'     => [1, 2],
        'rare'      => [3, 4],
        'epic'      => [4, 5],
        'legendary' => [5, 6],
        'unique'    => [0, 0], // uniques have fixed stats
    ];

    /**
     * Full drop roll: pick template, determine rarity, roll affixes.
     * Returns an array of item creation specs ready for ItemRepository::createInstance().
     *
     * @param array|null $lootTable    The monster's loot_table JSON array
     * @param int        $characterLvl Character level for smart loot scaling
     * @param int        $magicFind    Magic find bonus (0..300), boosts rare+ chances
     * @param int|null   $seed         Deterministic RNG seed for tests
     * @return array of ['template_key'=>string, 'rarity'=>string, 'rolled_stats'=>array]
     */
    public static function rollDrops(?array $lootTable, int $characterLvl = 1,
                                     int $magicFind = 0, ?int $seed = null): array
    {
        if (!$lootTable) {
            return [];
        }
        $rng = self::rng($seed);

        $drops = [];
        foreach ($lootTable as $entry) {
            $key    = $entry['template_key'] ?? null;
            $chance = (float)($entry['chance'] ?? 0.0);
            if (!$key || $rng() >= $chance) {
                continue;
            }

            // Determine item level (clamped to character level ±3)
            $minIlvl = max(1, (int)($entry['min_ilvl'] ?? 1));
            $maxIlvl = (int)($entry['max_ilvl'] ?? 20);
            $ilvl    = max($minIlvl, min($maxIlvl,
                $characterLvl - 3 + (int)round($rng() * 6)));

            $rarity     = self::rollRarity($magicFind, $rng);
            $affixes    = self::rollAffixes($key, $rarity, $ilvl, $rng);

            $drops[] = [
                'template_key' => $key,
                'rarity'       => $rarity,
                'rolled_stats' => $affixes,
            ];
        }
        return $drops;
    }

    /**
     * Create item instances from drop specs and place them in a character's inventory.
     * Returns list of placed items.
     */
    public static function createAndGrant(array $dropSpecs, int $characterId): array
    {
        $granted = [];
        foreach ($dropSpecs as $spec) {
            $tpl = $spec['template_key'];
            if (!ItemRepository::template($tpl)) {
                continue;
            }
            $rolledStats = !empty($spec['rolled_stats']) ? $spec['rolled_stats'] : null;
            $rarity      = $spec['rarity'] ?? 'normal';
            $itemId      = ItemRepository::createInstance($tpl, $characterId, 1, $rolledStats, $rarity);
            $slot = ItemRepository::addToInventory($characterId, $itemId);
            if ($slot >= 0) {
                $granted[] = [
                    'item_id'      => $itemId,
                    'template_key' => $tpl,
                    'rarity'       => $spec['rarity'] ?? 'normal',
                    'slot'         => $slot,
                    'affixes'      => $spec['rolled_stats'] ?? [],
                ];
            }
        }
        return $granted;
    }

    /** Backwards-compatible simple roll (used by LootService callers). */
    public static function roll(?array $lootTable, ?int $seed = null): array
    {
        $specs = self::rollDrops($lootTable, 1, 0, $seed);
        return array_column($specs, 'template_key');
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private static function rollRarity(int $magicFind, callable $rng): string
    {
        $weights = self::BASE_WEIGHTS;
        // Magic find up to +300 shifts weight from normal/magic into rare+
        $mf    = min(300, max(0, $magicFind)) / 300.0;
        $bonus = (int)round($mf * 80); // up to 80 extra weight to rare+
        $weights['rare']      += (int)round($bonus * 0.5);
        $weights['epic']      += (int)round($bonus * 0.3);
        $weights['legendary'] += (int)round($bonus * 0.15);
        $weights['unique']    += (int)round($bonus * 0.05);
        $weights['normal']    -= (int)round($bonus * 0.6);
        $weights['magic']     -= (int)round($bonus * 0.4);

        $total  = array_sum($weights);
        $roll   = (int)($rng() * $total);
        $cursor = 0;
        foreach ($weights as $rarity => $w) {
            $cursor += $w;
            if ($roll < $cursor) {
                return $rarity;
            }
        }
        return 'normal';
    }

    private static function rollAffixes(string $templateKey, string $rarity,
                                        int $ilvl, callable $rng): array
    {
        [$minA, $maxA] = self::AFFIX_COUNTS[$rarity] ?? [0, 0];
        if ($maxA === 0) {
            return [];
        }
        $count = $minA + (int)($rng() * ($maxA - $minA + 1));

        // Load affix pools from ContentService (cached JSON)
        $affixPool = self::affixPool($templateKey);
        if (empty($affixPool)) {
            // Fall back to synthetic affixes based on ilvl
            return self::syntheticAffixes($count, $ilvl, $rng);
        }

        $eligible = array_filter($affixPool, fn($a) => (int)($a['ilvl_required'] ?? 1) <= $ilvl);
        if (empty($eligible)) {
            return self::syntheticAffixes($count, $ilvl, $rng);
        }

        $rolled = [];
        $usedIds = [];
        for ($i = 0; $i < $count; $i++) {
            $pool = array_values(array_filter($eligible, fn($a) => !in_array($a['id'] ?? '', $usedIds, true)));
            if (empty($pool)) {
                break;
            }
            // Weighted random pick
            $affix = self::weightedPick($pool, $rng);
            if (!$affix) {
                continue;
            }
            $usedIds[] = $affix['id'] ?? '';
            // Roll stat values
            foreach ((array)($affix['mods'] ?? []) as $mod) {
                $min = (int)($mod['min'] ?? 1);
                $max = (int)($mod['max'] ?? $min);
                $value = $min + (int)($rng() * ($max - $min + 1));
                $rolled[$mod['stat'] ?? 'unknown'] = ($rolled[$mod['stat'] ?? 'unknown'] ?? 0) + $value;
            }
        }
        return $rolled;
    }

    /** Build a stat-type-appropriate affix pool from world_data content. */
    private static function affixPool(string $templateKey): array
    {
        // Determine item type from template (via DB — cached by PHP opcode cache)
        static $typeCache = [];
        if (!isset($typeCache[$templateKey])) {
            $tpl = \Aethermoor\Core\Database::fetch(
                'SELECT item_type FROM item_templates WHERE template_key = ? LIMIT 1',
                [$templateKey]
            );
            $typeCache[$templateKey] = $tpl ? ($tpl['item_type'] ?? 'misc') : 'misc';
        }
        $itemType = $typeCache[$templateKey];

        // Load from ContentService
        $expanded = ContentService::load('items/item_system_expanded.json');
        if (empty($expanded)) {
            return [];
        }
        $pools = $expanded['affix_pools'] ?? [];
        $pool  = $pools[$itemType] ?? $pools['weapon'] ?? [];

        // Also merge mined affixes if available
        $mined = ContentService::load('../game_data_mined/Items/item_modifiers.json');
        if ($mined) {
            $minedPrefixes = array_filter($mined['prefixes'] ?? [],
                fn($p) => in_array($itemType, (array)($p['item_types'] ?? []), true));
            $minedSuffixes = array_filter($mined['suffixes'] ?? [],
                fn($s) => in_array($itemType, (array)($s['item_types'] ?? []), true));
            $pool = array_merge($pool, array_values($minedPrefixes), array_values($minedSuffixes));
        }
        return $pool;
    }

    /** Synthetic affixes when no pool data is available. */
    private static function syntheticAffixes(int $count, int $ilvl, callable $rng): array
    {
        $synths = [
            'physical_damage', 'armor', 'strength', 'dexterity', 'intelligence',
            'vitality', 'attack_speed', 'crit_chance', 'elemental_resist',
        ];
        $result = [];
        for ($i = 0; $i < $count; $i++) {
            $stat  = $synths[(int)($rng() * count($synths))];
            $value = 1 + (int)($rng() * $ilvl * 2);
            $result[$stat] = ($result[$stat] ?? 0) + $value;
        }
        return $result;
    }

    private static function weightedPick(array $pool, callable $rng): ?array
    {
        $total = array_sum(array_column($pool, 'spawn_weight')) ?: count($pool);
        if ($total <= 0) {
            return $pool[0] ?? null;
        }
        $roll = (int)($rng() * $total);
        $cursor = 0;
        foreach ($pool as $entry) {
            $cursor += (int)($entry['spawn_weight'] ?? 1);
            if ($roll < $cursor) {
                return $entry;
            }
        }
        return $pool[0] ?? null;
    }

    private static function rng(?int $seed): callable
    {
        if ($seed === null) {
            return static fn(): float => mt_rand() / mt_getrandmax();
        }
        $state = $seed & 0x7fffffff;
        return static function () use (&$state): float {
            $state = ($state * 48271) % 0x7fffffff;
            return $state / 0x7fffffff;
        };
    }
}
