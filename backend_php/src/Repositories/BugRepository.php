<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

final class BugRepository
{
    public const SEVERITIES = ['low', 'medium', 'high', 'critical'];
    public const STATUSES   = ['open', 'triaged', 'in_progress', 'resolved', 'closed'];

    public static function create(?int $reporterId, ?string $reporterName, string $title, string $description, string $severity): int
    {
        return Database::insert(
            'INSERT INTO bug_reports (reporter_id, reporter_name, title, description, severity)
             VALUES (?, ?, ?, ?, ?)',
            [$reporterId, $reporterName, $title, $description, $severity]
        );
    }

    public static function find(int $id): ?array
    {
        return Database::fetch('SELECT * FROM bug_reports WHERE id = ?', [$id]);
    }

    public static function forReporter(int $reporterId): array
    {
        return Database::fetchAll(
            'SELECT id, title, severity, status, created_at FROM bug_reports WHERE reporter_id = ? ORDER BY id DESC',
            [$reporterId]
        );
    }

    public static function all(?string $status = null, ?string $severity = null, int $limit = 100): array
    {
        $sql = 'SELECT b.*, r.username AS reporter_username, a.username AS assignee_username
                FROM bug_reports b
                LEFT JOIN accounts r ON r.id = b.reporter_id
                LEFT JOIN accounts a ON a.id = b.assignee_id
                WHERE 1=1';
        $params = [];
        if ($status)   { $sql .= ' AND b.status = ?';   $params[] = $status; }
        if ($severity) { $sql .= ' AND b.severity = ?'; $params[] = $severity; }
        $sql .= ' ORDER BY FIELD(b.severity,"critical","high","medium","low"), b.id DESC LIMIT ?';
        $params[] = $limit;
        return Database::fetchAll($sql, $params);
    }

    public static function update(int $id, array $fields): void
    {
        $allowed = ['status', 'severity', 'assignee_id', 'resolution'];
        $set = []; $params = [];
        foreach ($fields as $k => $v) {
            if (in_array($k, $allowed, true)) { $set[] = "$k = ?"; $params[] = $v; }
        }
        if (!$set) { return; }
        $params[] = $id;
        Database::run('UPDATE bug_reports SET ' . implode(', ', $set) . ' WHERE id = ?', $params);
    }
}
