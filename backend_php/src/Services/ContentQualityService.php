<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/**
 * Advisory quality control checks run on every generated draft.
 *
 * Warnings are NEVER blocking. Admins retain full control.
 * Each warning is: ['code' => 'WARN_xxx', 'severity' => 'info|warn|error', 'message' => '...']
 */
final class ContentQualityService
{
    /**
     * Run all applicable checks for a content type and return warnings.
     * Called automatically by AIAuditService at draft creation time.
     *
     * @param string $contentType npc|quest|item|skill|lore
     * @param array  $data        The parsed draft data
     * @return array              Warning objects (empty = no issues)
     */
    public static function check(string $contentType, array $data): array
    {
        $warnings = [];

        // Common checks for all types
        $warnings = array_merge($warnings, self::checkNaming($contentType, $data));

        // Type-specific checks
        $warnings = array_merge($warnings, match ($contentType) {
            'npc'   => self::checkNpc($data),
            'quest' => self::checkQuest($data),
            'item'  => self::checkItem($data),
            'skill' => self::checkSkill($data),
            'lore'  => self::checkLore($data),
            default => [],
        });

        return $warnings;
    }

    // ─── Common ───────────────────────────────────────────────────────────────

    /** Check for key/name collisions in the live DB tables. */
    private static function checkNaming(string $contentType, array $data): array
    {
        $warnings = [];
        $keyField  = self::keyField($contentType);
        $table     = self::liveTable($contentType);

        if (!$keyField || !$table) {
            return $warnings;
        }

        $key = $data[$keyField] ?? null;
        if (!$key) {
            $warnings[] = self::warn('WARN_MISSING_KEY', 'warn',
                "No $keyField found in generated data. A key will be required before publishing.");
            return $warnings;
        }

        // Duplicate key
        if (Database::fetch("SELECT 1 FROM $table WHERE $keyField = ? LIMIT 1", [$key])) {
            $warnings[] = self::warn('WARN_DUPLICATE_KEY', 'error',
                "A $contentType with key '$key' already exists. Edit the key before publishing.");
        }

        // Name collision (best-effort; tables vary on whether name column is 'name' or 'title')
        $nameCol = self::nameColumn($contentType);
        $name    = $data['name'] ?? $data['title'] ?? null;
        if ($name && $nameCol) {
            $existing = Database::fetch("SELECT $keyField FROM $table WHERE $nameCol = ? LIMIT 1", [$name]);
            if ($existing && ($existing[$keyField] ?? null) !== $key) {
                $warnings[] = self::warn('WARN_DUPLICATE_NAME', 'warn',
                    "Another $contentType named '$name' already exists (key: {$existing[$keyField]}). Consider a different name.");
            }
        }

        return $warnings;
    }

    // ─── NPC ──────────────────────────────────────────────────────────────────

    private static function checkNpc(array $data): array
    {
        $warnings = [];

        // Faction consistency
        $factionKey = $data['faction_alignment'] ?? null;
        if ($factionKey) {
            $clean = strtolower(str_replace(' ', '_', $factionKey));
            if (!Database::fetch('SELECT 1 FROM factions WHERE faction_key = ? LIMIT 1', [$clean])) {
                $warnings[] = self::warn('WARN_FACTION_UNKNOWN', 'info',
                    "Faction '$factionKey' does not exist. The NPC references a faction that hasn't been created yet.");
            }
        }

        // Region / zone references in world_notes
        if (empty($data['world_notes'])) {
            $warnings[] = self::warn('WARN_NO_WORLD_NOTES', 'info',
                'No world_notes provided. Consider adding placement hints for the NPC in the game world.');
        }

        // Shop suggestions exist as items
        foreach ((array)($data['shop_suggestions'] ?? []) as $itemKey) {
            if (!Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$itemKey])) {
                $warnings[] = self::warn('WARN_ITEM_NOT_FOUND', 'info',
                    "Shop suggestion '$itemKey' is not an existing item template. Create it before linking.");
            }
        }

        return $warnings;
    }

    // ─── Quest ────────────────────────────────────────────────────────────────

    private static function checkQuest(array $data): array
    {
        $warnings = [];

        // Level range sanity
        $min = (int)($data['level_min'] ?? 0);
        $max = (int)($data['level_max'] ?? 0);
        if ($min > $max) {
            $warnings[] = self::warn('WARN_QUEST_LEVEL_RANGE', 'error',
                "level_min ($min) > level_max ($max). Fix before publishing.");
        }

        // Zone existence
        $zoneKey = $data['zone_key'] ?? null;
        if ($zoneKey && !Database::fetch('SELECT 1 FROM zones WHERE zone_key = ? LIMIT 1', [$zoneKey])) {
            $warnings[] = self::warn('WARN_ZONE_NOT_FOUND', 'warn',
                "Zone '$zoneKey' does not exist. The quest references a zone that hasn't been created.");
        }

        // Rewards balance
        $xp   = (int)($data['rewards']['xp']   ?? 0);
        $gold = (int)($data['rewards']['gold']  ?? 0);
        if ($xp === 0 && $gold === 0 && empty($data['rewards']['items'] ?? [])) {
            $warnings[] = self::warn('WARN_QUEST_NO_REWARD', 'warn',
                'Quest has no XP, gold, or item rewards. This may feel unrewarding to players.');
        }

        // Objectives exist
        if (empty($data['objectives'] ?? [])) {
            $warnings[] = self::warn('WARN_QUEST_NO_OBJECTIVES', 'error',
                'Quest has no objectives defined. At least one objective is required.');
        }

        return $warnings;
    }

    // ─── Item ─────────────────────────────────────────────────────────────────

    private static function checkItem(array $data): array
    {
        $warnings = [];

        // Basic balance — warn if vendor_value seems unreasonable for level
        $level = (int)($data['level_req'] ?? 1);
        $value = (int)($data['vendor_value'] ?? 0);
        $expectedMax = $level * 200;

        if ($value > $expectedMax) {
            $warnings[] = self::warn('WARN_ITEM_HIGH_VALUE', 'warn',
                "Vendor value ($value) seems high for item level $level (expected <= $expectedMax). Review for balance.");
        }

        // Warn if no affixes on magic/rare/unique items
        $rarity = $data['rarity'] ?? 'normal';
        if (in_array($rarity, ['magic', 'rare', 'unique', 'legendary'], true)) {
            if (empty($data['affixes'] ?? [])) {
                $warnings[] = self::warn('WARN_ITEM_NO_AFFIXES', 'warn',
                    "$rarity item has no affixes. Consider adding at least one prefix or suffix.");
            }
        }

        // Weapon without damage stats
        if (($data['item_type'] ?? '') === 'weapon') {
            $stats = $data['base_stats'] ?? [];
            if (empty($stats['damage_min']) && empty($stats['damage'])) {
                $warnings[] = self::warn('WARN_WEAPON_NO_DAMAGE', 'warn',
                    'Weapon has no damage stat in base_stats. Add damage_min/damage_max or damage.');
            }
        }

        return $warnings;
    }

    // ─── Skill ────────────────────────────────────────────────────────────────

    private static function checkSkill(array $data): array
    {
        $warnings = [];

        // Mana cost sanity
        $manaCost = (int)($data['mana_cost'] ?? 0);
        $cooldown = (int)($data['cooldown_seconds'] ?? 0);

        if ($manaCost === 0 && $cooldown === 0 && ($data['skill_type'] ?? '') === 'active') {
            $warnings[] = self::warn('WARN_SKILL_NO_COST', 'warn',
                'Active skill has no mana cost and no cooldown. This may cause balance issues (infinite spam).');
        }

        // Scaling check
        $scaling = $data['scaling'] ?? [];
        if (empty($scaling)) {
            $warnings[] = self::warn('WARN_SKILL_NO_SCALING', 'warn',
                'Skill has no scaling data. Without scaling it cannot be leveled up meaningfully.');
        } elseif (count($scaling) > 0) {
            // Check that damage increases with level
            $lastDmg = 0;
            foreach ($scaling as $s) {
                $dmg = (int)($s['damage_pct'] ?? 0);
                if ($dmg > 0 && $dmg <= $lastDmg) {
                    $warnings[] = self::warn('WARN_SKILL_SCALING_FLAT', 'info',
                        'Skill damage does not increase with level at some point in the scaling table. Review for player progression feel.');
                    break;
                }
                if ($dmg > 0) { $lastDmg = $dmg; }
            }
        }

        // Synergy references
        foreach ((array)($data['synergies'] ?? []) as $sKey) {
            if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$sKey])) {
                $warnings[] = self::warn('WARN_SKILL_SYNERGY_MISSING', 'info',
                    "Synergy skill '$sKey' does not exist yet. Create it before the synergy becomes active.");
            }
        }

        return $warnings;
    }

    // ─── Lore ─────────────────────────────────────────────────────────────────

    private static function checkLore(array $data): array
    {
        $warnings = [];

        $content = $data['content'] ?? '';
        if (str_word_count($content) < 50) {
            $warnings[] = self::warn('WARN_LORE_SHORT', 'info',
                'Lore content is very short (< 50 words). Consider expanding for a better player experience.');
        }

        $regionKey = $data['region_key'] ?? null;
        if ($regionKey && !Database::fetch('SELECT 1 FROM regions WHERE region_key = ? LIMIT 1', [$regionKey])) {
            $warnings[] = self::warn('WARN_LORE_REGION_MISSING', 'warn',
                "Region '$regionKey' does not exist. Create the region before publishing this lore.");
        }

        $factionKey = $data['faction_key'] ?? null;
        if ($factionKey && !Database::fetch('SELECT 1 FROM factions WHERE faction_key = ? LIMIT 1', [$factionKey])) {
            $warnings[] = self::warn('WARN_LORE_FACTION_MISSING', 'info',
                "Faction '$factionKey' does not exist yet. Lore can still be published.");
        }

        return $warnings;
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private static function warn(string $code, string $severity, string $message): array
    {
        return ['code' => $code, 'severity' => $severity, 'message' => $message];
    }

    private static function nameColumn(string $contentType): ?string
    {
        return match ($contentType) {
            'lore'  => 'title',   // lore_entries has no 'name' column
            'npc', 'quest', 'item', 'skill' => 'name',
            default => null,
        };
    }

    private static function keyField(string $contentType): ?string
    {
        return match ($contentType) {
            'npc'   => 'npc_key',
            'quest' => 'quest_key',
            'item'  => 'template_key',
            'skill' => 'skill_key',
            'lore'  => 'lore_key',
            default => null,
        };
    }

    private static function liveTable(string $contentType): ?string
    {
        return match ($contentType) {
            'npc'   => 'npc_templates',
            'quest' => 'quests',
            'item'  => 'item_templates',
            'skill' => 'skill_templates',
            'lore'  => 'lore_entries',
            default => null,
        };
    }
}
