<?php
namespace Aethermoor\Services;

use Aethermoor\AI\ProviderHealthService;
use Aethermoor\AI\ProviderUsageTracking;
use Aethermoor\Repositories\AIGenerationRepository;

/**
 * Powers the admin AI workspace.
 * Provides queue views, comparison data, version history, and the dashboard.
 */
final class AIWorkspaceService
{
    private const CONTENT_TYPES = ['npc', 'quest', 'item', 'skill', 'lore'];

    /**
     * Full workspace overview: counts for each queue per content type.
     * Used to populate the workspace landing page.
     */
    public static function queueCounts(): array
    {
        $out = [];
        foreach (self::CONTENT_TYPES as $type) {
            $out[$type] = AIGenerationRepository::countDraftsByStatus($type);
        }
        return $out;
    }

    /** Return drafts in a specific queue (status) with optional content type filter. */
    public static function queue(string $status, ?string $contentType = null, int $limit = 50): array
    {
        $validStatuses = ['generated', 'reviewed', 'approved', 'published', 'rejected', 'archived'];
        if (!in_array($status, $validStatuses, true)) {
            return ['ok' => false, 'error' => "Invalid status '$status'"];
        }
        $drafts = AIGenerationRepository::listDrafts($contentType, $status, $limit);
        return ['ok' => true, 'status' => $status, 'content_type' => $contentType, 'drafts' => $drafts];
    }

    /**
     * Comparison view: returns two drafts side-by-side for review.
     * Admins use this to choose between generated variants before approving one.
     */
    public static function compare(int $draftIdA, int $draftIdB): array
    {
        $a = AIGenerationRepository::findDraft($draftIdA);
        $b = AIGenerationRepository::findDraft($draftIdB);

        if (!$a || !$b) {
            return ['ok' => false, 'error' => 'One or both drafts not found'];
        }
        if ($a['content_type'] !== $b['content_type']) {
            return ['ok' => false, 'error' => 'Drafts must be the same content type to compare'];
        }

        return ['ok' => true, 'draft_a' => $a, 'draft_b' => $b, 'content_type' => $a['content_type']];
    }

    /** Full version history for a content item (all drafts ever generated for it). */
    public static function history(string $contentType, string $contentKey): array
    {
        return AIGenerationRepository::versionHistory($contentType, $contentKey);
    }

    /** Generation job history with full audit — for the Prompt Viewer tab. */
    public static function generationHistory(
        ?string $contentType = null,
        int     $limit       = 50
    ): array {
        return AIGenerationRepository::listJobs($contentType, null, null, $limit);
    }

    /**
     * Provider usage dashboard data:
     *   - health status (live)
     *   - aggregate usage totals for the last 30 days
     *   - daily breakdown for charts
     */
    public static function providerDashboard(): array
    {
        return [
            'health'    => ProviderHealthService::status(),
            'totals'    => ProviderUsageTracking::totals(30),
            'daily'     => ProviderUsageTracking::summary(null, null, 30),
        ];
    }

    /** Single draft detail — for the diff / review view. */
    public static function draftDetail(int $draftId): array
    {
        $draft = AIGenerationRepository::findDraft($draftId);
        if (!$draft) {
            return ['ok' => false, 'error' => 'Draft not found'];
        }
        return ['ok' => true, 'draft' => $draft];
    }
}
