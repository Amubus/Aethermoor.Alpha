<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;

final class AdminReportController
{
    private static function row2report(array $r): array
    {
        return [
            'id'            => (int)$r['id'],
            'title'         => $r['title'],
            'category'      => 'bug',
            'severity'      => $r['severity'],
            'status'        => $r['status'],
            'reporter'      => $r['reporter_name'] ?? $r['reporter_username'] ?? 'Anonymous',
            'assignedTo'    => $r['assignee_username'] ?? null,
            'createdAt'     => $r['created_at'],
            'description'   => $r['description'],
            'steps'         => null,
            'screenshots'   => [],
            'notes'         => [],
            'linkedReports' => [],
        ];
    }

    /** GET /api/admin/reports?status=&severity=&limit=&offset= */
    public function index(Request $req, ?array $auth = null): void
    {
        $limit  = min(200, max(1, (int)$req->input('limit', 50)));
        $offset = max(0, (int)$req->input('offset', 0));
        $status = $req->input('status');
        $sev    = $req->input('severity');

        $sql    = 'SELECT br.*, ra.username AS reporter_username, aa.username AS assignee_username
                   FROM bug_reports br
                   LEFT JOIN accounts ra ON ra.id = br.reporter_id
                   LEFT JOIN accounts aa ON aa.id = br.assignee_id
                   WHERE 1=1';
        $params = [];
        if ($status) { $sql .= ' AND br.status = ?'; $params[] = $status; }
        if ($sev)    { $sql .= ' AND br.severity = ?'; $params[] = $sev; }
        $sql .= ' ORDER BY br.created_at DESC LIMIT ? OFFSET ?';
        $params[] = $limit;
        $params[] = $offset;

        $rows    = Database::fetchAll($sql, $params);
        Response::ok(['reports' => array_map([self::class, 'row2report'], $rows)]);
    }

    /** GET /api/admin/reports/search?q= */
    public function search(Request $req, ?array $auth = null): void
    {
        $q     = $req->input('q', '');
        $rows  = Database::fetchAll(
            'SELECT br.id, br.title, br.severity FROM bug_reports br WHERE br.title LIKE ? ORDER BY br.created_at DESC LIMIT 20',
            ["%$q%"]
        );
        Response::ok(['reports' => $rows]);
    }

    /** GET /api/admin/reports/{id} */
    public function show(Request $req, ?array $auth = null): void
    {
        $id  = (int)($req->params['id'] ?? 0);
        $row = Database::fetch(
            'SELECT br.*, ra.username AS reporter_username, aa.username AS assignee_username
             FROM bug_reports br
             LEFT JOIN accounts ra ON ra.id = br.reporter_id
             LEFT JOIN accounts aa ON aa.id = br.assignee_id
             WHERE br.id = ?',
            [$id]
        );
        if (!$row) Response::error('not_found', 'Report not found', 404);
        Response::ok(['report' => self::row2report($row)]);
    }

    /** PUT /api/admin/reports/{id}/assign */
    public function assign(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $adminId = (int)$req->input('adminId', 0) ?: null;
        Database::run('UPDATE bug_reports SET assignee_id = ? WHERE id = ?', [$adminId, $id]);
        AuditRepository::log((int)$auth['account_id'], 'admin.assign_report', "bug:$id", ['to' => $adminId], $req->ip());
        Response::ok(['assigned' => $id]);
    }

    /** PUT /api/admin/reports/{id}/status */
    public function updateStatus(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $status = $req->input('status', 'open');
        $note   = $req->input('note', '');
        Database::run('UPDATE bug_reports SET status = ?, resolution = ? WHERE id = ?', [$status, $note ?: null, $id]);
        AuditRepository::log((int)$auth['account_id'], 'admin.update_report_status', "bug:$id", ['status' => $status], $req->ip());
        Response::ok(['updated' => $id, 'status' => $status]);
    }

    /** POST /api/admin/reports/{id}/notes */
    public function addNote(Request $req, ?array $auth = null): void
    {
        $id   = (int)($req->params['id'] ?? 0);
        $text = trim($req->input('text', ''));
        // Append note to resolution field as a simple implementation
        $existing = Database::fetch('SELECT resolution FROM bug_reports WHERE id = ?', [$id]);
        $combined = ($existing['resolution'] ?? '') . "\n[Note] " . $text;
        Database::run('UPDATE bug_reports SET resolution = ? WHERE id = ?', [trim($combined), $id]);
        Response::ok(['added' => true]);
    }

    /** PUT /api/admin/reports/{id}/links */
    public function updateLinks(Request $req, ?array $auth = null): void
    {
        Response::ok(['updated' => true]);
    }
}
