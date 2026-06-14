<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Core\Validator;
use Aethermoor\Repositories\AccountRepository;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\BugRepository;

/**
 * Bug Tracking Foundation (Phase 1.5 Task 10).
 * Players submit bugs; admins triage/assign/resolve. Every state change is audited.
 */
final class BugController
{
    /** POST /api/bugs — submit a bug (auth required). */
    public function submit(Request $req, ?array $auth = null): void
    {
        Validator::make($req->body)
            ->required('title')->string('title', 3, 160)
            ->required('description')->string('description', 5, 5000)
            ->in('severity', BugRepository::SEVERITIES)
            ->validate();

        $severity = in_array($req->input('severity'), BugRepository::SEVERITIES, true)
            ? $req->input('severity') : 'medium';

        $id = BugRepository::create(
            (int)$auth['account_id'], $auth['username'] ?? null,
            trim($req->input('title')), (string)$req->input('description'), $severity
        );
        AuditRepository::log((int)$auth['account_id'], 'bug.submit', "bug:$id", ['severity' => $severity], $req->ip());
        Response::ok(['bug_id' => $id, 'status' => 'open'], 201);
    }

    /** GET /api/bugs/mine — the caller's submitted bugs. */
    public function mine(Request $req, ?array $auth = null): void
    {
        Response::ok(['bugs' => BugRepository::forReporter((int)$auth['account_id'])]);
    }

    /** GET /api/admin/bugs?status=&severity= — admin queue. */
    public function adminList(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status');
        $severity = $req->input('severity');
        $status = in_array($status, BugRepository::STATUSES, true) ? $status : null;
        $severity = in_array($severity, BugRepository::SEVERITIES, true) ? $severity : null;
        Response::ok(['bugs' => BugRepository::all($status, $severity)]);
    }

    /** PUT /api/admin/bugs/{id} — triage/assign/resolve (admin). */
    public function adminUpdate(Request $req, ?array $auth = null): void
    {
        $id = (int)($req->params['id'] ?? 0);
        $bug = BugRepository::find($id);
        if (!$bug) {
            Response::error('not_found', 'Bug not found', 404);
        }
        $fields = [];
        if (($s = $req->input('status')) !== null) {
            if (!in_array($s, BugRepository::STATUSES, true)) {
                Response::error('invalid_status', 'Bad status', 422, ['allowed' => BugRepository::STATUSES]);
            }
            $fields['status'] = $s;
        }
        if (($sev = $req->input('severity')) !== null) {
            if (!in_array($sev, BugRepository::SEVERITIES, true)) {
                Response::error('invalid_severity', 'Bad severity', 422, ['allowed' => BugRepository::SEVERITIES]);
            }
            $fields['severity'] = $sev;
        }
        if (($assignee = $req->input('assignee_id')) !== null) {
            if ($assignee !== '' && $assignee !== null && !AccountRepository::findById((int)$assignee)) {
                Response::error('invalid_assignee', 'Assignee account not found', 422);
            }
            $fields['assignee_id'] = $assignee === '' ? null : (int)$assignee;
        }
        if (($res = $req->input('resolution')) !== null) {
            $fields['resolution'] = (string)$res;
        }
        if (!$fields) {
            Response::error('no_changes', 'No valid fields to update', 422);
        }
        BugRepository::update($id, $fields);
        AuditRepository::log((int)$auth['account_id'], 'bug.update', "bug:$id", $fields, $req->ip());
        Response::ok(['bug' => BugRepository::find($id)]);
    }
}
