<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

final class AuditRepository
{
    public static function log(?int $actorId, string $action, ?string $target = null, ?array $detail = null, string $ip = ''): void
    {
        Database::run(
            'INSERT INTO audit_logs (actor_id, action, target, detail, ip) VALUES (?, ?, ?, ?, ?)',
            [$actorId, $action, $target, $detail ? json_encode($detail) : null, $ip]
        );
    }

    public static function recent(int $limit = 100): array
    {
        return Database::fetchAll(
            'SELECT a.*, acc.username AS actor_name
             FROM audit_logs a LEFT JOIN accounts acc ON acc.id = a.actor_id
             ORDER BY a.id DESC LIMIT ?',
            [$limit]
        );
    }
}
