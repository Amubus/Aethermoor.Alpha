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
        return (int)round(100 * pow($level, 2.1));
    }

    public static function maxHp(int $vitality, int $level): int
    {
        return 40 + ($vitality * 6) + ($level * 8);
    }

    public static function maxMana(int $intelligence, int $level): int
    {
        return 10 + ($intelligence * 4) + ($level * 2);
    }

    // Maps JSON attribute names that don't exist in the DB to their closest equivalent.
    private const ATTR_ALIAS = ['wisdom' => 'intelligence', 'charisma' => 'dexterity'];

    /** Derive a fresh level-1 character payload for a class. */
    public static function newCharacterStats(string $classKey): array
    {
        $class = ContentService::class($classKey);
        $attrs = self::DEFAULT_ATTRS;

        if ($class) {
            // Map primary/secondary attribute names to our 4 DB columns.
            $primary   = self::ATTR_ALIAS[$class['primary_attribute']   ?? ''] ?? ($class['primary_attribute']   ?? null);
            $secondary = self::ATTR_ALIAS[$class['secondary_attribute'] ?? ''] ?? ($class['secondary_attribute'] ?? null);

            // Boost the class's key stats above the default 10 baseline.
            if ($primary && array_key_exists($primary, $attrs))   { $attrs[$primary]   = 14; }
            if ($secondary && array_key_exists($secondary, $attrs)) { $attrs[$secondary] = 12; }
            // Non-primary/secondary attrs drop slightly to 8 for differentiation.
            foreach ($attrs as $a => $v) {
                if ($a !== $primary && $a !== $secondary) {
                    $attrs[$a] = 8;
                }
            }
        }

        // Use class base_hp/base_mp from JSON when available; fall back to formula.
        $maxHp   = isset($class['base_hp'])  ? (int)$class['base_hp']  : self::maxHp($attrs['vitality'], 1);
        $maxMana = isset($class['base_mp'])  ? (int)$class['base_mp']  : self::maxMana($attrs['intelligence'], 1);

        return [
            'class_key'     => $classKey,
            'strength'      => $attrs['strength'],
            'dexterity'     => $attrs['dexterity'],
            'intelligence'  => $attrs['intelligence'],
            'vitality'      => $attrs['vitality'],
            'hp'      => $maxHp,  'max_hp'   => $maxHp,
            'mana'    => $maxMana, 'max_mana' => $maxMana,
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

        // Determine which two attributes grow per level based on class primary/secondary.
        $class         = ContentService::class($char['class_key'] ?? '');
        $primary       = self::ATTR_ALIAS[$class['primary_attribute']   ?? ''] ?? ($class['primary_attribute']   ?? 'strength');
        $secondary     = self::ATTR_ALIAS[$class['secondary_attribute'] ?? ''] ?? ($class['secondary_attribute'] ?? 'vitality');
        // Fallback: primary must be one of our 4 DB attrs.
        if (!array_key_exists($primary, self::DEFAULT_ATTRS))   { $primary   = 'strength'; }
        if (!array_key_exists($secondary, self::DEFAULT_ATTRS)) { $secondary = 'vitality'; }

        while ($level < 100 && $exp >= self::xpForNextLevel($level)) {
            $exp -= self::xpForNextLevel($level);
            $level++;
            $gained++;
            // Class-weighted growth: +1 to primary and +1 to secondary per level.
            switch ($primary)   { case 'strength': $str += 1; break; case 'dexterity': $dex += 1; break; case 'intelligence': $int += 1; break; case 'vitality': $vit += 1; break; }
            switch ($secondary) { case 'strength': $str += 1; break; case 'dexterity': $dex += 1; break; case 'intelligence': $int += 1; break; case 'vitality': $vit += 1; break; }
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
