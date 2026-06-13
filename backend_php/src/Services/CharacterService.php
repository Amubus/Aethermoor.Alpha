<?php
namespace Aethermoor\Services;

/**
 * Character stat derivation and leveling. All formulas are documented in
 * docs/combat_foundation.md and are data-driven where class data exists.
 */
final class CharacterService
{
    // Starting attribute spread by archetype; falls back to balanced.
    private const DEFAULT_ATTRS = ['strength' => 10, 'dexterity' => 10, 'intelligence' => 10, 'vitality' => 10];

    /** XP required to advance FROM the given level to the next. */
    public static function xpForNextLevel(int $level): int
    {
        // Smooth super-linear curve: 100 * level^1.5 (rounded).
        return (int)round(100 * pow($level, 1.5));
    }

    public static function maxHp(int $vitality, int $level): int
    {
        return 40 + ($vitality * 6) + ($level * 8);
    }

    public static function maxMana(int $intelligence, int $level): int
    {
        return 10 + ($intelligence * 4) + ($level * 2);
    }

    /** Derive a fresh level-1 character payload for a class. */
    public static function newCharacterStats(string $classKey): array
    {
        $class = ContentService::class($classKey);
        $attrs = self::DEFAULT_ATTRS;
        if ($class && isset($class['base_stats']) && is_array($class['base_stats'])) {
            foreach (['strength', 'dexterity', 'intelligence', 'vitality'] as $a) {
                if (isset($class['base_stats'][$a])) {
                    $attrs[$a] = (int)$class['base_stats'][$a];
                }
            }
        }
        $maxHp = self::maxHp($attrs['vitality'], 1);
        $maxMana = self::maxMana($attrs['intelligence'], 1);
        return [
            'class_key' => $classKey,
            'strength' => $attrs['strength'],
            'dexterity' => $attrs['dexterity'],
            'intelligence' => $attrs['intelligence'],
            'vitality' => $attrs['vitality'],
            'hp' => $maxHp, 'max_hp' => $maxHp,
            'mana' => $maxMana, 'max_mana' => $maxMana,
        ];
    }

    /**
     * Compute effective combat stats from base attributes + equipped gear.
     * @param array $char       character row
     * @param array $equipment  rows from ItemRepository::equipment() (each has base_stats/rolled_stats JSON)
     */
    public static function combatStats(array $char, array $equipment = []): array
    {
        $stats = [
            'damage'    => 2,                       // bare-hand base
            'armor'     => 0,
            'strength'  => (int)$char['strength'],
            'dexterity' => (int)$char['dexterity'],
            'crit_bonus' => 0.0,
            'resistances' => ['fire' => 0, 'cold' => 0, 'lightning' => 0, 'chaos' => 0],
        ];
        foreach ($equipment as $eq) {
            $base = self::decodeStats($eq['base_stats'] ?? null);
            $rolled = self::decodeStats($eq['rolled_stats'] ?? null);
            foreach ([$base, $rolled] as $src) {
                $stats['damage'] += (int)($src['damage'] ?? 0);
                $stats['armor']  += (int)($src['armor'] ?? 0);
                $stats['strength'] += (int)($src['strength'] ?? 0);
                $stats['dexterity'] += (int)($src['dexterity'] ?? 0);
                foreach (['fire', 'cold', 'lightning', 'chaos'] as $el) {
                    $stats['resistances'][$el] += (int)($src["resist_$el"] ?? 0);
                }
            }
        }
        return $stats;
    }

    private static function decodeStats($json): array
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

    /**
     * Apply XP to a character row, processing any level-ups.
     * Returns the updated mutable fields + how many levels were gained.
     */
    public static function grantExperience(array $char, int $xp): array
    {
        $level = (int)$char['level'];
        $exp = (int)$char['experience'] + max(0, $xp);
        $str = (int)$char['strength'];
        $dex = (int)$char['dexterity'];
        $int = (int)$char['intelligence'];
        $vit = (int)$char['vitality'];
        $gained = 0;

        while ($level < 100 && $exp >= self::xpForNextLevel($level)) {
            $exp -= self::xpForNextLevel($level);
            $level++;
            $gained++;
            // +3 attribute points per level, archetype-weighted toward primary stats.
            $str += 1; $dex += 1; $int += 1; $vit += 1; // baseline +1 each (4 pts) keeps growth steady
        }

        $maxHp = self::maxHp($vit, $level);
        $maxMana = self::maxMana($int, $level);

        return [
            'fields' => [
                'level' => $level,
                'experience' => $exp,
                'strength' => $str, 'dexterity' => $dex,
                'intelligence' => $int, 'vitality' => $vit,
                'max_hp' => $maxHp,
                'max_mana' => $maxMana,
                // refill to new max on level up; otherwise leave current hp as-is
                'hp' => $gained > 0 ? $maxHp : (int)$char['hp'],
                'mana' => $gained > 0 ? $maxMana : (int)$char['mana'],
            ],
            'levels_gained' => $gained,
            'xp_to_next' => self::xpForNextLevel($level),
        ];
    }
}
