<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\ContentVersionRepository;

/**
 * Workflow engine for content versioning.
 * Status transitions: draft → review → approved → published → archived
 *
 * Each "publish" for a given content type also calls the appropriate
 * live-table update so the change immediately appears in-game.
 */
final class ContentVersioningService
{
    private const VALID_TYPES = [
        'zone', 'region', 'monster', 'item', 'skill', 'npc', 'quest', 'event', 'weather', 'shop',
    ];

    /**
     * Create a draft snapshot for a content item.
     * Does not touch the live table.
     */
    public static function draft(
        string $contentType,
        string $contentKey,
        array  $data,
        int    $actorId,
        ?string $notes = null
    ): array {
        self::assertValidType($contentType);
        $versionId = ContentVersionRepository::create($contentType, $contentKey, $data, 'draft', $actorId, $notes);
        AuditRepository::log($actorId, "content.draft.$contentType", $contentKey, ['version_id' => $versionId], '');
        $version = ContentVersionRepository::find($versionId);
        return ['ok' => true, 'version' => $version];
    }

    /**
     * Transition a version to the next status.
     * Allowed: draft→review, review→approved, approved→published, *→archived
     * On 'published', also syncs the live content table.
     */
    public static function transition(int $versionId, string $newStatus, int $actorId): array
    {
        $version = ContentVersionRepository::find($versionId);
        if (!$version) {
            return self::err('not_found', 'Version not found');
        }
        $current = $version['status'];
        $allowed = ContentVersionRepository::allowedTransitions($current);
        if (!in_array($newStatus, $allowed, true)) {
            return self::err(
                'invalid_transition',
                "Cannot transition from '$current' to '$newStatus'. Allowed: " . implode(', ', $allowed)
            );
        }
        ContentVersionRepository::transition($versionId, $newStatus, $actorId);
        if ($newStatus === 'published') {
            self::syncLiveTable($version['content_type'], $version['content_key'], $version['data'] ?? []);
        }
        AuditRepository::log($actorId, "content.{$newStatus}.{$version['content_type']}",
            $version['content_key'], ['version_id' => $versionId], '');
        $updated = ContentVersionRepository::find($versionId);
        return ['ok' => true, 'version' => $updated];
    }

    /** List versions with optional filters. */
    public static function list(string $contentType, ?string $status = null, int $limit = 50): array
    {
        self::assertValidType($contentType);
        return ContentVersionRepository::listLatest($contentType, $status, $limit);
    }

    /** Full history for one content item. */
    public static function history(string $contentType, string $contentKey): array
    {
        self::assertValidType($contentType);
        return ContentVersionRepository::history($contentType, $contentKey);
    }

    // ─── Live table sync ─────────────────────────────────────────────────────

    /**
     * When a version is published, write the data_json fields back to the
     * authoritative live table so the change is immediately in-game.
     */
    private static function syncLiveTable(string $contentType, string $contentKey, array $data): void
    {
        switch ($contentType) {
            case 'monster':
                self::syncMonster($contentKey, $data);
                break;
            case 'item':
                self::syncItem($contentKey, $data);
                break;
            case 'skill':
                self::syncSkill($contentKey, $data);
                break;
            case 'zone':
                self::syncZone($contentKey, $data);
                break;
            case 'npc':
                self::syncNpc($contentKey, $data);
                break;
            case 'quest':
                self::syncQuest($contentKey, $data);
                break;
            case 'event':
                Database::run(
                    "UPDATE world_events SET status = 'published' WHERE event_key = ?",
                    [$contentKey]
                );
                break;
            case 'region':
                Database::run(
                    "UPDATE regions SET status = 'published' WHERE region_key = ?",
                    [$contentKey]
                );
                break;
        }
    }

    private static function syncMonster(string $key, array $d): void
    {
        $exists = Database::fetch('SELECT monster_key FROM monster_templates WHERE monster_key = ? LIMIT 1', [$key]);
        if ($exists) {
            $sets = [];
            $params = [];
            foreach (['name','level','max_hp','damage','armor','xp_reward','gold_min','gold_max'] as $f) {
                if (array_key_exists($f, $d)) {
                    $sets[] = "$f = ?";
                    $params[] = $d[$f];
                }
            }
            // Accept gold_reward as alias for gold_min
            if (!array_key_exists('gold_min', $d) && array_key_exists('gold_reward', $d)) {
                $sets[]   = 'gold_min = ?';
                $params[] = $d['gold_reward'];
            }
            if (array_key_exists('loot_table', $d)) {
                $sets[]   = 'loot_table = ?';
                $params[] = is_array($d['loot_table']) ? json_encode($d['loot_table']) : $d['loot_table'];
            }
            if (array_key_exists('resistances', $d)) {
                $sets[]   = 'resistances = ?';
                $params[] = is_array($d['resistances']) ? json_encode($d['resistances']) : $d['resistances'];
            }
            if ($sets) {
                $sets[]   = "status = 'published'";
                $params[] = $key;
                Database::run('UPDATE monster_templates SET ' . implode(', ', $sets) . ' WHERE monster_key = ?', $params);
            }
        } else {
            $goldMin = (int)($d['gold_min'] ?? $d['gold_reward'] ?? 1);
            $goldMax = (int)($d['gold_max'] ?? $d['gold_reward'] ?? $goldMin);
            Database::run(
                'INSERT INTO monster_templates
                 (monster_key, name, level, max_hp, damage, armor, xp_reward, gold_min, gold_max,
                  loot_table, resistances, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $key, $d['name'] ?? $key, (int)($d['level'] ?? 1),
                    (int)($d['max_hp'] ?? 30), (int)($d['damage'] ?? 5),
                    (int)($d['armor'] ?? 0), (int)($d['xp_reward'] ?? 10),
                    $goldMin, $goldMax,
                    isset($d['loot_table']) ? json_encode($d['loot_table']) : null,
                    isset($d['resistances']) ? json_encode($d['resistances']) : null,
                    'published',
                ]
            );
        }
    }

    private static function syncItem(string $key, array $d): void
    {
        $exists = Database::fetch('SELECT template_key FROM item_templates WHERE template_key = ? LIMIT 1', [$key]);
        if ($exists) {
            $sets = [];
            $params = [];
            foreach (['name', 'item_type', 'equip_slot', 'level_req', 'vendor_value'] as $f) {
                if (array_key_exists($f, $d)) {
                    $sets[]   = "$f = ?";
                    $params[] = $d[$f];
                }
            }
            // Accept 'value' as alias for vendor_value
            if (!array_key_exists('vendor_value', $d) && array_key_exists('value', $d)) {
                $sets[]   = 'vendor_value = ?';
                $params[] = $d['value'];
            }
            if (array_key_exists('base_stats', $d)) {
                $sets[]   = 'base_stats = ?';
                $params[] = is_array($d['base_stats']) ? json_encode($d['base_stats']) : $d['base_stats'];
            }
            if ($sets) {
                $sets[]   = "status = 'published'";
                $params[] = $key;
                Database::run('UPDATE item_templates SET ' . implode(', ', $sets) . ' WHERE template_key = ?', $params);
            }
        } else {
            Database::run(
                'INSERT INTO item_templates
                 (template_key, name, item_type, equip_slot, base_stats, level_req, vendor_value, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $key, $d['name'] ?? $key, $d['item_type'] ?? 'misc',
                    $d['equip_slot'] ?? null,
                    isset($d['base_stats']) ? json_encode($d['base_stats']) : null,
                    (int)($d['level_req'] ?? 1),
                    (int)($d['vendor_value'] ?? $d['value'] ?? 0),
                    'published',
                ]
            );
        }
    }

    private static function syncSkill(string $key, array $d): void
    {
        // skill_templates table: skill_key, name, skill_type, class_key, data (JSON), status
        // Extra fields (tags, mana_cost, etc.) live in the data JSON column.
        $exists = Database::fetch('SELECT skill_key FROM skill_templates WHERE skill_key = ? LIMIT 1', [$key]);
        if (isset($d['tags']) && is_array($d['tags'])) {
            $d['tags'] = implode(',', array_filter($d['tags']));
        }
        $extraData = array_diff_key($d, array_flip(['skill_key', 'name', 'skill_type', 'class_key', 'status']));

        if ($exists) {
            $sets = [];
            $params = [];
            foreach (['name', 'skill_type', 'class_key'] as $f) {
                if (array_key_exists($f, $d)) {
                    $sets[]   = "$f = ?";
                    $params[] = $d[$f];
                }
            }
            // Merge extra fields into data JSON
            $current = Database::fetch('SELECT data FROM skill_templates WHERE skill_key = ? LIMIT 1', [$key]);
            $currentData = $current ? (json_decode($current['data'] ?? '{}', true) ?? []) : [];
            $merged = array_merge($currentData, $extraData);
            $sets[]   = 'data = ?';
            $params[] = json_encode($merged);
            $sets[]   = "status = 'published'";
            $params[] = $key;
            Database::run('UPDATE skill_templates SET ' . implode(', ', $sets) . ' WHERE skill_key = ?', $params);
        } else {
            Database::run(
                'INSERT INTO skill_templates (skill_key, name, skill_type, class_key, data, status)
                 VALUES (?, ?, ?, ?, ?, ?)',
                [
                    $key, $d['name'] ?? $key,
                    $d['skill_type'] ?? 'active',
                    $d['class_key']  ?? null,
                    $extraData ? json_encode($extraData) : null,
                    'published',
                ]
            );
        }
    }

    private static function syncZone(string $key, array $d): void
    {
        $exists = Database::fetch('SELECT zone_key FROM zones WHERE zone_key = ? LIMIT 1', [$key]);
        if ($exists) {
            $sets = [];
            $params = [];
            foreach (['name', 'level_min', 'level_max', 'region_key'] as $f) {
                if (array_key_exists($f, $d)) {
                    $sets[]   = "$f = ?";
                    $params[] = $d[$f];
                }
            }
            if ($sets) {
                $sets[]   = "status = 'published'";
                $params[] = $key;
                Database::run('UPDATE zones SET ' . implode(', ', $sets) . ' WHERE zone_key = ?', $params);
            }
        } else {
            Database::run(
                'INSERT INTO zones (zone_key, name, level_min, level_max, region_key, status)
                 VALUES (?, ?, ?, ?, ?, ?)',
                [
                    $key, $d['name'] ?? $key,
                    (int)($d['level_min'] ?? 1), (int)($d['level_max'] ?? 5),
                    $d['region_key'] ?? null, 'published',
                ]
            );
        }
    }

    private static function syncNpc(string $key, array $d): void
    {
        $exists = Database::fetch('SELECT npc_key FROM npc_templates WHERE npc_key = ? LIMIT 1', [$key]);
        if ($exists) {
            Database::run("UPDATE npc_templates SET status = 'published' WHERE npc_key = ?", [$key]);
        } else {
            Database::run(
                "INSERT INTO npc_templates (npc_key, name, zone_key, npc_type, level, status)
                 VALUES (?, ?, ?, ?, ?, 'published')",
                [$key, $d['name'] ?? $key, $d['zone_key'] ?? null, $d['npc_type'] ?? 'generic', (int)($d['level'] ?? 1)]
            );
        }
    }

    private static function syncQuest(string $key, array $d): void
    {
        Database::run("UPDATE quests SET status = 'published' WHERE quest_key = ?", [$key]);
    }

    private static function assertValidType(string $type): void
    {
        if (!in_array($type, self::VALID_TYPES, true)) {
            throw new \InvalidArgumentException("Unknown content type: $type");
        }
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
