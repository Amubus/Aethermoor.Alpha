<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\AIAuditService;
use Aethermoor\Services\NpcGeneratorService;
use Aethermoor\Services\QuestGeneratorService;
use Aethermoor\Services\ItemGeneratorService;
use Aethermoor\Services\SkillGeneratorService;
use Aethermoor\Services\LoreGeneratorService;
use Aethermoor\Repositories\AIGenerationRepository;

/**
 * Handles all AI generation endpoints.
 *
 * Routes:
 *   POST /api/admin/ai/generate/{type}  — generate a new draft
 *   GET  /api/admin/ai/drafts           — list all drafts (filterable)
 *   GET  /api/admin/ai/drafts/{id}      — single draft detail
 *   PUT  /api/admin/ai/drafts/{id}      — edit draft data
 *   POST /api/admin/ai/drafts/{id}/review   — mark reviewed
 *   POST /api/admin/ai/drafts/{id}/approve  — approve
 *   POST /api/admin/ai/drafts/{id}/reject   — reject
 *   POST /api/admin/ai/drafts/{id}/publish  — publish (requires approved)
 *   POST /api/admin/ai/drafts/{id}/archive  — archive
 *   POST /api/admin/ai/drafts/{id}/rollback — re-generate from same inputs
 *   GET  /api/admin/ai/history/{type}/{key} — version history for a content item
 */
final class AIGeneratorController
{
    // ─── Generation ───────────────────────────────────────────────────────────

    public function generate(Request $req, ?array $auth = null): void
    {
        $type = $req->params['type'] ?? '';
        $data = $req->all();

        [$errors, $prompt] = $this->buildPrompt($type, $data);
        if ($errors !== null) {
            Response::error('validation_failed', implode('; ', $errors), 422);
            return;
        }

        $options = [
            'provider_key' => $data['provider_key'] ?? null,
            'model'        => $data['model']        ?? '',
            'temperature'  => $data['temperature']  ?? 0.8,
            'max_tokens'   => $data['max_tokens']   ?? 2048,
        ];

        $result = AIAuditService::generate(
            $type,
            $prompt['title'],
            $prompt['user_prompt'],
            $data,
            (int)$auth['account_id'],
            'text',
            $prompt['system_prompt'] ?? '',
            $options
        );

        if (!($result['ok'] ?? false)) {
            Response::error('generation_failed', $result['error'] ?? 'Generation failed', 502);
            return;
        }

        Response::created($result);
    }

    // ─── Draft management ─────────────────────────────────────────────────────

    public function listDrafts(Request $req, ?array $auth = null): void
    {
        $type   = $req->query['content_type'] ?? null;
        $status = $req->query['status']       ?? null;
        $limit  = min((int)($req->query['limit'] ?? 50), 200);
        $offset = (int)($req->query['offset'] ?? 0);

        $drafts = AIGenerationRepository::listDrafts($type, $status, $limit, $offset);
        Response::ok(['drafts' => $drafts, 'count' => count($drafts)]);
    }

    public function showDraft(Request $req, ?array $auth = null): void
    {
        $draft = AIGenerationRepository::findDraft((int)$req->params['id']);
        if (!$draft) {
            Response::error('not_found', 'Draft not found', 404);
            return;
        }
        Response::ok(['draft' => $draft]);
    }

    public function updateDraft(Request $req, ?array $auth = null): void
    {
        $result = AIAuditService::updateDraftData(
            (int)$req->params['id'],
            $req->all(),
            (int)$auth['account_id']
        );
        $this->respond($result);
    }

    public function reviewDraft(Request $req, ?array $auth = null): void
    {
        $notes  = $req->body['notes'] ?? '';
        $result = AIAuditService::markReviewed((int)$req->params['id'], (int)$auth['account_id'], $notes);
        $this->respond($result);
    }

    public function approveDraft(Request $req, ?array $auth = null): void
    {
        $result = AIAuditService::approve((int)$req->params['id'], (int)$auth['account_id']);
        $this->respond($result);
    }

    public function rejectDraft(Request $req, ?array $auth = null): void
    {
        $reason = $req->body['reason'] ?? 'No reason given';
        $result = AIAuditService::reject((int)$req->params['id'], (int)$auth['account_id'], $reason);
        $this->respond($result);
    }

    public function publishDraft(Request $req, ?array $auth = null): void
    {
        $result = AIAuditService::publish((int)$req->params['id'], (int)$auth['account_id']);
        $this->respond($result);
    }

    public function archiveDraft(Request $req, ?array $auth = null): void
    {
        $result = AIAuditService::archive((int)$req->params['id'], (int)$auth['account_id']);
        $this->respond($result);
    }

    public function rollbackDraft(Request $req, ?array $auth = null): void
    {
        $overrides = array_intersect_key($req->all(), array_flip(['provider_key','model','temperature','max_tokens']));
        $result    = AIAuditService::rollback((int)$req->params['id'], (int)$auth['account_id'], $overrides);
        if ($result['ok'] ?? false) {
            Response::created($result);
        } else {
            Response::error('rollback_failed', $result['error'] ?? 'Rollback failed', 422);
        }
    }

    public function versionHistory(Request $req, ?array $auth = null): void
    {
        $contentType = $req->params['type'] ?? '';
        $contentKey  = $req->params['key']  ?? '';
        if (!$contentType || !$contentKey) {
            Response::error('validation_failed', 'type and key are required', 422);
            return;
        }
        $history = AIGenerationRepository::versionHistory($contentType, $contentKey);
        Response::ok(['content_type' => $contentType, 'content_key' => $contentKey, 'history' => $history]);
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private function buildPrompt(string $type, array $data): array
    {
        [$errors, $prompt] = match ($type) {
            'npc'   => [NpcGeneratorService::validate($data),   NpcGeneratorService::buildPrompt($data)],
            'quest' => [QuestGeneratorService::validate($data), QuestGeneratorService::buildPrompt($data)],
            'item'  => [ItemGeneratorService::validate($data),  ItemGeneratorService::buildPrompt($data)],
            'skill' => [SkillGeneratorService::validate($data), SkillGeneratorService::buildPrompt($data)],
            'lore'  => [LoreGeneratorService::validate($data),  LoreGeneratorService::buildPrompt($data)],
            default => [["Unsupported content type '$type'. Valid: npc, quest, item, skill, lore"], null],
        };

        if (!empty($errors)) {
            return [$errors, null];
        }
        if (!($prompt['ok'] ?? false)) {
            return [[$prompt['error'] ?? 'Prompt build failed'], null];
        }

        $prompt['title'] = $data['title'] ?? match ($type) {
            'npc'   => NpcGeneratorService::defaultTitle($data),
            'quest' => QuestGeneratorService::defaultTitle($data),
            'item'  => ItemGeneratorService::defaultTitle($data),
            'skill' => SkillGeneratorService::defaultTitle($data),
            'lore'  => LoreGeneratorService::defaultTitle($data),
            default => ucfirst($type) . ' (generated)',
        };

        return [null, $prompt];
    }

    private function respond(array $result): void
    {
        if ($result['ok'] ?? false) {
            Response::ok($result);
        } else {
            $msg  = $result['error'] ?? 'Operation failed';
            $code = str_contains($msg, 'not found') ? 404 : 422;
            Response::error('operation_failed', $msg, $code);
        }
    }
}
