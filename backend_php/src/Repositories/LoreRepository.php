<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

final class LoreRepository
{
    public static function create(array $d): void
    {
        Database::run(
            'INSERT INTO lore_entries
               (lore_key, title, lore_type, region_key, faction_key, content, tags, status, data)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $d['lore_key'], $d['title'], $d['lore_type'] ?? 'history',
                $d['region_key'] ?? null, $d['faction_key'] ?? null,
                $d['content'], $d['tags'] ?? null,
                $d['status'] ?? 'draft',
                isset($d['data']) ? json_encode($d['data']) : null,
            ]
        );
    }

    public static function find(string $loreKey): ?array
    {
        $row = Database::fetch('SELECT * FROM lore_entries WHERE lore_key = ? LIMIT 1', [$loreKey]);
        if ($row && isset($row['data']) && is_string($row['data'])) {
            $row['data'] = json_decode($row['data'], true) ?? [];
        }
        return $row ?: null;
    }

    public static function update(string $loreKey, array $d): void
    {
        $sets = []; $params = [];
        foreach (['title','lore_type','region_key','faction_key','content','tags','status'] as $f) {
            if (array_key_exists($f, $d)) { $sets[] = "$f = ?"; $params[] = $d[$f]; }
        }
        if (isset($d['data'])) {
            $sets[] = 'data = ?';
            $params[] = is_array($d['data']) ? json_encode($d['data']) : $d['data'];
        }
        if ($sets) {
            $params[] = $loreKey;
            Database::run('UPDATE lore_entries SET ' . implode(', ', $sets) . ', updated_at = NOW() WHERE lore_key = ?', $params);
        }
    }

    public static function delete(string $loreKey): void
    {
        Database::run('DELETE FROM lore_entries WHERE lore_key = ?', [$loreKey]);
    }

    public static function list(
        ?string $loreType  = null,
        ?string $regionKey = null,
        ?string $status    = null,
        int     $limit     = 50
    ): array {
        $where = ['1=1']; $params = [];
        if ($loreType)  { $where[] = 'lore_type = ?';  $params[] = $loreType; }
        if ($regionKey) { $where[] = 'region_key = ?'; $params[] = $regionKey; }
        if ($status)    { $where[] = 'status = ?';     $params[] = $status; }
        $params[] = $limit;

        return Database::fetchAll(
            'SELECT id, lore_key, title, lore_type, region_key, faction_key, tags, status, created_at, updated_at
               FROM lore_entries WHERE ' . implode(' AND ', $where) . ' ORDER BY created_at DESC LIMIT ?',
            $params
        );
    }

    public static function exists(string $loreKey): bool
    {
        return (bool)Database::fetch('SELECT 1 FROM lore_entries WHERE lore_key = ? LIMIT 1', [$loreKey]);
    }
}
