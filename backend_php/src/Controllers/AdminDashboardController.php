<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;

final class AdminDashboardController
{
    /** GET /api/admin/dashboard/stats */
    public function stats(Request $req, ?array $auth = null): void
    {
        $totalUsers    = (int)(Database::fetch('SELECT COUNT(*) AS c FROM accounts')['c'] ?? 0);
        $newUsersToday = (int)(Database::fetch("SELECT COUNT(*) AS c FROM accounts WHERE DATE(created_at) = CURDATE()")['c'] ?? 0);
        $activeToday   = (int)(Database::fetch(
            "SELECT COUNT(DISTINCT account_id) AS c FROM sessions WHERE last_seen >= DATE_SUB(NOW(), INTERVAL 24 HOUR) AND revoked = 0"
        )['c'] ?? 0);
        $bannedUsers   = (int)(Database::fetch('SELECT COUNT(*) AS c FROM accounts WHERE is_active = 0')['c'] ?? 0);
        $totalChars    = (int)(Database::fetch('SELECT COUNT(*) AS c FROM characters')['c'] ?? 0);

        $charsByClass = [];
        foreach (Database::fetchAll('SELECT class_key, COUNT(*) AS c FROM characters GROUP BY class_key') as $r) {
            $charsByClass[$r['class_key']] = (int)$r['c'];
        }

        $openBugs = (int)(Database::fetch(
            "SELECT COUNT(*) AS c FROM bug_reports WHERE status NOT IN ('resolved','closed')"
        )['c'] ?? 0);
        $bugsBySev = [];
        foreach (Database::fetchAll(
            "SELECT severity, COUNT(*) AS c FROM bug_reports WHERE status NOT IN ('resolved','closed') GROUP BY severity"
        ) as $r) {
            $bugsBySev[$r['severity']] = (int)$r['c'];
        }

        Response::ok([
            'totalUsers'         => $totalUsers,
            'newUsersToday'      => $newUsersToday,
            'activeToday'        => $activeToday,
            'bannedUsers'        => $bannedUsers,
            'newBansWeek'        => 0,
            'totalCharacters'    => $totalChars,
            'charactersByClass'  => $charsByClass,
            'itemsInCirculation' => 0,
            'newItemsToday'      => 0,
            'totalExchanges'     => 0,
            'exchangesToday'     => 0,
            'openBugReports'     => $openBugs,
            'bugsBySeverity'     => $bugsBySev,
            'avgResponseTime'    => 0,
            'uptimeSeconds'      => 0,
            'serverOnline'       => true,
        ]);
    }

    /** GET /api/admin/dashboard/charts */
    public function charts(Request $req, ?array $auth = null): void
    {
        // No time-series in DB yet — return empty datasets so the panel renders.
        Response::ok([
            'userActivity'    => ['labels' => [], 'logins' => [], 'playtime' => []],
            'itemCirculation' => [],
            'bugSeverity'     => [],
            'serverMetrics'   => ['labels' => [], 'cpu' => [], 'memory' => [], 'connections' => []],
        ]);
    }

    /** GET /api/admin/dashboard/recent-actions?limit=10 */
    public function recentActions(Request $req, ?array $auth = null): void
    {
        $limit = min(100, max(1, (int)$req->input('limit', 10)));
        $rows  = Database::fetchAll(
            'SELECT al.created_at, al.action, al.target, al.detail, a.username
             FROM audit_logs al
             LEFT JOIN accounts a ON a.id = al.actor_id
             ORDER BY al.created_at DESC
             LIMIT ?',
            [$limit]
        );

        $actions = array_map(fn($r) => [
            'timestamp' => $r['created_at'],
            'admin'     => $r['username'] ?? 'System',
            'action'    => $r['action'],
            'target'    => $r['target'],
            'details'   => $r['detail'] ? json_decode($r['detail'], true) : null,
        ], $rows);

        Response::ok(['actions' => $actions]);
    }
}
