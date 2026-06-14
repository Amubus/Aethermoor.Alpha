<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\AssetAuditService;
use Aethermoor\Services\SpriteGeneratorService;
use Aethermoor\Services\PortraitGeneratorService;
use Aethermoor\Services\ItemIconGeneratorService;
use Aethermoor\Services\EquipmentGeneratorService;
use Aethermoor\Services\MonsterArtGeneratorService;
use Aethermoor\Services\NpcArtGeneratorService;
use Aethermoor\Services\WorldAssetGeneratorService;
use Aethermoor\Repositories\AssetGenerationRepository;

final class AssetGeneratorController
{
    // ─── Sprite ──────────────────────────────────────────────────────────────

    public static function generateSprite(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = SpriteGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── Portrait ────────────────────────────────────────────────────────────

    public static function generatePortrait(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = PortraitGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── Item Icon ───────────────────────────────────────────────────────────

    public static function generateItemIcon(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = ItemIconGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── Equipment ───────────────────────────────────────────────────────────

    public static function generateEquipment(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = EquipmentGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── Monster art ─────────────────────────────────────────────────────────

    public static function generateMonster(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = MonsterArtGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── NPC art ─────────────────────────────────────────────────────────────

    public static function generateNpcArt(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = NpcArtGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── World assets ────────────────────────────────────────────────────────

    public static function generateWorldAsset(Request $req, array $auth): void
    {
        $inputs  = $req->body();
        $params  = WorldAssetGeneratorService::buildPrompt($inputs);
        self::runGeneration($params, $inputs, $auth['account_id']);
    }

    // ─── Draft fetch ─────────────────────────────────────────────────────────

    public static function getDraft(Request $req, array $auth, array $params): void
    {
        $draftId = (int)($params['id'] ?? 0);
        $draft   = AssetGenerationRepository::findDraft($draftId);
        if (!$draft) { Response::error('Draft not found', 404); return; }
        Response::ok(['draft' => $draft]);
    }

    public static function getDraftByKey(Request $req, array $auth, array $params): void
    {
        $key   = $params['key'] ?? '';
        $draft = AssetGenerationRepository::findDraftByKey($key);
        if (!$draft) { Response::error('Draft not found', 404); return; }
        Response::ok(['draft' => $draft]);
    }

    public static function listDrafts(Request $req, array $auth): void
    {
        $q    = $req->query();
        $list = AssetGenerationRepository::listDrafts(
            $q['asset_type'] ?? null,
            $q['status']     ?? null,
            min((int)($q['limit']  ?? 50), 200),
            (int)($q['offset'] ?? 0)
        );
        Response::ok(['drafts' => $list]);
    }

    // ─── Private helper ──────────────────────────────────────────────────────

    private static function runGeneration(array $params, array $inputs, int $actorId): void
    {
        if (!($params['ok'] ?? false)) {
            Response::error($params['error'] ?? 'Generation parameters invalid', 422);
            return;
        }

        $result = AssetAuditService::generate(
            $params['asset_type'],
            $params['prompt'],
            $params['title'],
            array_merge($inputs, $params['metadata'] ?? []),
            $actorId,
            [
                'negative_prompt' => $params['negative_prompt'] ?? '',
                'style'           => $params['style']           ?? 'pixel_art',
                'width'           => $params['width']           ?? 64,
                'height'          => $params['height']          ?? 64,
                'content_key'     => $inputs['content_key']     ?? null,
            ]
        );

        if (!$result['ok']) {
            Response::error($result['error'] ?? 'Generation failed', 500);
            return;
        }

        Response::ok(['draft' => $result['draft'], 'warnings' => $result['warnings']]);
    }
}
