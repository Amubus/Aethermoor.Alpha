<?php
namespace Aethermoor\Services;

/**
 * Data-driven loot rolling from a monster's loot_table:
 *   [{"template_key":"sword_iron","chance":0.25}, ...]
 * Returns the list of template keys that dropped. Seedable for tests.
 */
final class LootService
{
    public static function roll(?array $lootTable, ?int $seed = null): array
    {
        if (!$lootTable) {
            return [];
        }
        $rng = $seed === null
            ? static fn(): float => mt_rand() / mt_getrandmax()
            : self::seededRng($seed);

        $drops = [];
        foreach ($lootTable as $entry) {
            $key = $entry['template_key'] ?? null;
            $chance = (float)($entry['chance'] ?? 0);
            if ($key && $rng() < $chance) {
                $drops[] = $key;
            }
        }
        return $drops;
    }

    private static function seededRng(int $seed): callable
    {
        $state = $seed & 0x7fffffff;
        return static function () use (&$state): float {
            $state = ($state * 48271) % 0x7fffffff;
            return $state / 0x7fffffff;
        };
    }
}
