<?php
namespace Aethermoor\Services;

use Aethermoor\Repositories\AssetGenerationRepository;
use Aethermoor\Repositories\AssetManifestRepository;
use Aethermoor\AI\Asset\AssetProviderUsageTracking;

/**
 * Admin workspace queries — queues, search, comparison, version viewer, usage stats.
 * All methods are read-only; mutations go through AssetAuditService.
 */
final class AssetWorkspaceService
{
    /** Return drafts grouped by workflow stage for workspace queue view. */
    public static function queues(string $assetType): array
    {
        return [
            'generated' => AssetGenerationRepository::listDrafts($assetType, 'generated', 50),
            'reviewed'  => AssetGenerationRepository::listDrafts($assetType, 'reviewed',  50),
            'approved'  => AssetGenerationRepository::listDrafts($assetType, 'approved',  50),
        ];
    }

    /** List published assets for a type with pagination. */
    public static function published(string $assetType, int $limit = 50, int $offset = 0): array
    {
        return AssetGenerationRepository::listDrafts($assetType, 'published', $limit, $offset);
    }

    /** Full-text search across title, content_key, asset_type. */
    public static function search(string $query, ?string $assetType = null, int $limit = 50): array
    {
        return AssetGenerationRepository::searchDrafts($query, $assetType, $limit);
    }

    /** Return all versions of a content_key for the version viewer. */
    public static function versionHistory(string $assetType, string $contentKey): array
    {
        return AssetGenerationRepository::versionHistory($assetType, $contentKey);
    }

    /** Return two drafts side-by-side for comparison UI. */
    public static function compare(int $draftIdA, int $draftIdB): array
    {
        return [
            'a' => AssetGenerationRepository::findDraft($draftIdA),
            'b' => AssetGenerationRepository::findDraft($draftIdB),
        ];
    }

    /** Status counts per asset type for dashboard overview. */
    public static function statusOverview(): array
    {
        $types = [
            'sprite', 'portrait', 'item_icon', 'equipment',
            'monster', 'npc_art', 'boss_art', 'world', 'tile',
        ];
        $out = [];
        foreach ($types as $t) {
            $out[$t] = AssetGenerationRepository::countByStatus($t);
        }
        return $out;
    }

    /** Provider usage summary (last N days). */
    public static function usageSummary(int $days = 30): array
    {
        return [
            'by_provider' => AssetProviderUsageTracking::summary(null, $days),
            'totals'      => AssetProviderUsageTracking::totals($days),
        ];
    }

    /** Manifest summary (counts, version). */
    public static function manifestSummary(): array
    {
        return AssetManifestService::summary();
    }

    /** Active manifest entries for a type. */
    public static function activeAssets(?string $assetType = null): array
    {
        return AssetManifestRepository::listActive($assetType);
    }
}
