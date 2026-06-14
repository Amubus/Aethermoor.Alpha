<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\NpcBuilderRepository;
use Aethermoor\Repositories\QuestRepository;
use Aethermoor\Repositories\RegionRepository;
use Aethermoor\Repositories\ClientVersionRepository;

/**
 * Read-only content API service.
 * Returns published content for all types.
 * Used by the game client and external tools.
 */
final class ContentApiService
{
    // ─── World ────────────────────────────────────────────────────────────────

    public static function world(): array
    {
        $zones   = Database::fetchAll("SELECT * FROM zones ORDER BY level_min, name");
        $regions = Database::fetchAll("SELECT * FROM regions WHERE status = 'published' ORDER BY name");

        foreach ($zones as &$z) {
            $z['weather'] = RegionRepository::zoneWeather($z['zone_key']);
            $z['events']  = RegionRepository::activeEvents($z['zone_key']);
        }
        unset($z);

        return [
            'regions' => $regions,
            'zones'   => $zones,
        ];
    }

    public static function zone(string $zoneKey): ?array
    {
        $zone = Database::fetch('SELECT * FROM zones WHERE zone_key = ? LIMIT 1', [$zoneKey]);
        if (!$zone) {
            return null;
        }
        $zone['weather']      = RegionRepository::zoneWeather($zoneKey);
        $zone['events']       = RegionRepository::activeEvents($zoneKey);
        $zone['spawn_rules']  = RegionRepository::allSpawnRules($zoneKey);
        return $zone;
    }

    // ─── NPCs ─────────────────────────────────────────────────────────────────

    public static function npcs(?string $zoneKey = null): array
    {
        return NpcBuilderRepository::allNpcs('published', $zoneKey);
    }

    public static function npc(string $npcKey): ?array
    {
        $npc = NpcBuilderRepository::findNpc($npcKey);
        if (!$npc || $npc['status'] !== 'published') {
            return null;
        }
        if ($npc['dialogue_key']) {
            $npc['dialogue'] = NpcBuilderRepository::findDialogue($npc['dialogue_key']);
        }
        if ($npc['shop_key']) {
            $npc['shop'] = NpcBuilderRepository::findShop($npc['shop_key']);
        }
        return $npc;
    }

    // ─── Monsters ─────────────────────────────────────────────────────────────

    public static function monsters(?string $zoneKey = null): array
    {
        if ($zoneKey) {
            return Database::fetchAll(
                "SELECT mt.* FROM monster_templates mt
                 JOIN monster_spawns ms ON ms.monster_key = mt.monster_key
                 WHERE ms.zone_key = ? AND mt.status = 'published' GROUP BY mt.monster_key",
                [$zoneKey]
            );
        }
        return Database::fetchAll("SELECT * FROM monster_templates WHERE status = 'published' ORDER BY level");
    }

    public static function monster(string $monsterKey): ?array
    {
        $row = Database::fetch(
            "SELECT * FROM monster_templates WHERE monster_key = ? AND status = 'published' LIMIT 1",
            [$monsterKey]
        );
        if (!$row) {
            return null;
        }
        foreach (['loot_table', 'resistances'] as $j) {
            if (isset($row[$j]) && is_string($row[$j])) {
                $row[$j] = json_decode($row[$j], true) ?? [];
            }
        }
        $row['skills'] = Database::fetchAll(
            'SELECT ms.*, st.name FROM monster_skills ms
             JOIN skill_templates st ON st.skill_key = ms.skill_key
             WHERE ms.monster_key = ?',
            [$monsterKey]
        );
        return $row;
    }

    // ─── Items ────────────────────────────────────────────────────────────────

    public static function items(?string $itemType = null): array
    {
        if ($itemType) {
            $rows = Database::fetchAll(
                "SELECT * FROM item_templates WHERE status = 'published' AND item_type = ? ORDER BY name",
                [$itemType]
            );
        } else {
            $rows = Database::fetchAll(
                "SELECT * FROM item_templates WHERE status = 'published' ORDER BY item_type, name"
            );
        }
        return array_map([self::class, 'decodeItem'], $rows);
    }

    public static function item(string $templateKey): ?array
    {
        $row = Database::fetch(
            "SELECT * FROM item_templates WHERE template_key = ? AND status = 'published' LIMIT 1",
            [$templateKey]
        );
        return $row ? self::decodeItem($row) : null;
    }

    // ─── Skills ───────────────────────────────────────────────────────────────

    public static function skills(): array
    {
        $rows = Database::fetchAll(
            "SELECT * FROM skill_templates WHERE status = 'published' ORDER BY required_level, name"
        );
        return array_map([self::class, 'decodeSkill'], $rows);
    }

    public static function skill(string $skillKey): ?array
    {
        $row = Database::fetch(
            "SELECT * FROM skill_templates WHERE skill_key = ? AND status = 'published' LIMIT 1",
            [$skillKey]
        );
        return $row ? self::decodeSkill($row) : null;
    }

    // ─── Quests ───────────────────────────────────────────────────────────────

    public static function quests(?string $chainKey = null): array
    {
        return QuestRepository::allQuests('published', $chainKey);
    }

    public static function quest(string $questKey): ?array
    {
        $q = QuestRepository::findQuest($questKey);
        return ($q && ($q['status'] ?? '') === 'published') ? $q : null;
    }

    public static function questChains(): array
    {
        return QuestRepository::allChains('published');
    }

    // ─── Events ───────────────────────────────────────────────────────────────

    public static function events(?string $zoneKey = null): array
    {
        return RegionRepository::activeEvents($zoneKey);
    }

    // ─── Client Version ───────────────────────────────────────────────────────

    public static function latestVersion(): ?array
    {
        return ClientVersionRepository::latestPublished();
    }

    // ─── Decode helpers ───────────────────────────────────────────────────────

    private static function decodeItem(array $row): array
    {
        if (isset($row['base_stats']) && is_string($row['base_stats'])) {
            $row['base_stats'] = json_decode($row['base_stats'], true) ?? [];
        }
        return $row;
    }

    private static function decodeSkill(array $row): array
    {
        if (isset($row['tags'])) {
            $row['tags_array'] = array_values(array_filter(explode(',', (string)$row['tags'])));
        }
        return $row;
    }
}
