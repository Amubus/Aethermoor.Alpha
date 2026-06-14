<?php
namespace Aethermoor\Services;

use Aethermoor\AI\Asset\AssetProviderRegistry;
use Aethermoor\AI\Asset\AssetProviderUsageTracking;
use Aethermoor\AI\Asset\AssetRequest;
use Aethermoor\Repositories\AssetGenerationRepository;
use Aethermoor\Repositories\AssetManifestRepository;

/**
 * Central orchestrator for the AI asset generation workflow.
 * generate() → [generated] → review() → [reviewed] → approve() → [approved]
 *                                                                 → publish() → [published]
 *                                     → reject() → [rejected]
 * rollback() → deactivates manifest entry, re-publishes previous version.
 */
final class AssetAuditService
{
    // ─── Generation ──────────────────────────────────────────────────────────

    /**
     * Run generation. Tries providers in priority order.
     * Returns ['ok'=>true,'draft'=>[...],'warnings'=>[...]] or ['ok'=>false,'error'=>'...'].
     */
    public static function generate(
        string $assetType,
        string $prompt,
        string $title,
        array  $inputs,
        int    $actorId,
        array  $options = []
    ): array {
        $negativePrompt = $options['negative_prompt'] ?? '';
        $style          = $options['style']           ?? 'pixel_art';
        $width          = (int)($options['width']     ?? 64);
        $height         = (int)($options['height']    ?? 64);
        $contentKey     = $options['content_key']     ?? null;

        $providers = AssetProviderRegistry::forCategory($assetType);
        if (empty($providers)) {
            return ['ok' => false, 'error' => 'No asset providers enabled for ' . $assetType];
        }

        $lastError  = null;
        foreach ($providers as $provider) {
            if (!$provider) { continue; }

            // Two-step: resolve model from a scratch request, then build the real one
            $scratch = new AssetRequest(
                assetType: $assetType, prompt: $prompt,
                negativePrompt: $negativePrompt, style: $style,
                width: $width, height: $height, model: '', metadata: $inputs
            );
            $model   = $provider->resolveModel($scratch);
            $request = new AssetRequest(
                assetType:      $assetType,
                prompt:         $prompt,
                negativePrompt: $negativePrompt,
                style:          $style,
                width:          $width,
                height:         $height,
                model:          $model,
                metadata:       $inputs
            );

            $jobId = AssetGenerationRepository::createJob([
                'job_key'             => $request->jobKey,
                'asset_type'          => $assetType,
                'provider_key'        => $provider->providerKey(),
                'model'               => $model,
                'prompt'              => $prompt,
                'negative_prompt'     => $negativePrompt,
                'style'               => $style,
                'width'               => $width,
                'height'              => $height,
                'actor_id'            => $actorId,
                'generation_metadata' => $inputs,
            ]);

            $start    = microtime(true);
            $response = $provider->generate($request);
            $ms       = (int)((microtime(true) - $start) * 1000);

            AssetProviderUsageTracking::record(
                $provider->providerKey(), $assetType,
                $response->costEstimate ?? 0.0,
                !$response->success
            );

            if (!$response->success) {
                AssetGenerationRepository::completeJob($jobId, [
                    'status'        => 'failed',
                    'generation_ms' => $ms,
                    'error_message' => $response->errorMessage,
                ]);
                $lastError = $response->errorMessage;
                continue;
            }

            // Save to staging
            try {
                $draftKey = bin2hex(random_bytes(12));
                $filePath = AssetStorageService::save(
                    $response->imageBase64, $assetType, $draftKey, $response->format
                );
            } catch (\Throwable $e) {
                AssetGenerationRepository::completeJob($jobId, [
                    'status'        => 'failed',
                    'generation_ms' => $ms,
                    'error_message' => 'Storage error: ' . $e->getMessage(),
                ]);
                $lastError = 'Storage error: ' . $e->getMessage();
                continue;
            }

            AssetGenerationRepository::completeJob($jobId, [
                'status'        => 'completed',
                'cost_estimate' => $response->costEstimate ?? 0.0,
                'generation_ms' => $ms,
                'raw_response'  => $response->rawResponse,
            ]);

            // Quality check (advisory only)
            $warnings = [];
            try {
                $warnings = AssetQualityService::check($assetType, $filePath, $inputs);
            } catch (\Throwable) {}

            // Determine version number
            $versionNumber = 1;
            if ($contentKey) {
                $history = AssetGenerationRepository::versionHistory($assetType, $contentKey);
                $versionNumber = count($history) + 1;
            }

            [$imgW, $imgH] = $response->width > 0
                ? [$response->width, $response->height]
                : [0, 0];

            $draftId = AssetGenerationRepository::createDraft([
                'draft_key'       => $draftKey,
                'job_id'          => $jobId,
                'asset_type'      => $assetType,
                'content_key'     => $contentKey,
                'title'           => $title,
                'file_path'       => $filePath,
                'file_size'       => file_exists($filePath) ? filesize($filePath) : 0,
                'width'           => $imgW,
                'height'          => $imgH,
                'format'          => $response->format,
                'asset_metadata'  => $inputs,
                'inputs_snapshot' => array_merge($inputs, [
                    'prompt' => $prompt, 'style' => $style,
                    'width'  => $width,  'height' => $height,
                ]),
                'version_number'  => $versionNumber,
                'quality_warnings'=> $warnings,
            ]);

            $draft = AssetGenerationRepository::findDraft($draftId);
            if (!$draft) {
                return ['ok' => false, 'error' => 'Draft could not be retrieved after creation'];
            }

            return ['ok' => true, 'draft' => $draft, 'warnings' => $warnings];
        }

        return ['ok' => false, 'error' => $lastError ?? 'All providers failed'];
    }

    // ─── Workflow transitions ─────────────────────────────────────────────────

    public static function review(int $draftId, int $reviewerId, string $notes = ''): array
    {
        return self::transition($draftId, 'reviewed', [
            'reviewed_by'  => $reviewerId,
            'review_notes' => $notes,
        ]);
    }

    public static function approve(int $draftId, int $approverId): array
    {
        return self::transition($draftId, 'approved', ['approved_by' => $approverId]);
    }

    public static function reject(int $draftId, int $rejectorId, string $reason): array
    {
        $draft = AssetGenerationRepository::findDraft($draftId);
        if (!$draft) { return self::notFound(); }
        if (!in_array($draft['status'], ['generated', 'reviewed', 'approved'])) {
            return ['ok' => false, 'error' => "Cannot reject a {$draft['status']} draft"];
        }
        AssetGenerationRepository::transitionDraft($draftId, 'rejected', [
            'rejected_by'      => $rejectorId,
            'rejection_reason' => $reason,
        ]);
        if ($draft['file_path']) {
            AssetStorageService::deleteStagingFile($draft['file_path']);
        }
        return ['ok' => true, 'draft' => AssetGenerationRepository::findDraft($draftId)];
    }

    public static function publish(int $draftId, int $publisherId): array
    {
        $draft = AssetGenerationRepository::findDraft($draftId);
        if (!$draft)                        { return self::notFound(); }
        if ($draft['status'] !== 'approved') {
            return ['ok' => false, 'error' => 'Draft must be approved before publishing'];
        }
        if (!$draft['content_key']) {
            return ['ok' => false, 'error' => 'Draft has no content_key — set it before publishing'];
        }

        try {
            $pub = AssetStorageService::publish(
                $draft['file_path'],
                $draft['asset_type'],
                $draft['content_key'],
                $draft['format']
            );
        } catch (\Throwable $e) {
            return ['ok' => false, 'error' => 'Publish failed: ' . $e->getMessage()];
        }

        AssetGenerationRepository::transitionDraft($draftId, 'published', [
            'published_by'   => $publisherId,
            'published_path' => $pub['path'],
        ]);

        AssetManifestRepository::upsert([
            'asset_type'    => $draft['asset_type'],
            'content_key'   => $draft['content_key'],
            'draft_id'      => $draftId,
            'relative_path' => $pub['relative_path'],
            'file_size'     => $pub['size'],
            'width'         => $pub['width'],
            'height'        => $pub['height'],
            'format'        => $draft['format'],
            'checksum'      => $pub['checksum'],
            'published_by'  => $publisherId,
            'asset_metadata'=> $draft['asset_metadata'] ?? [],
        ]);

        AssetManifestService::rebuildManifestFile();

        return ['ok' => true, 'draft' => AssetGenerationRepository::findDraft($draftId), 'published' => $pub];
    }

    public static function archive(int $draftId, int $actorId): array
    {
        return self::transition($draftId, 'archived', []);
    }

    public static function rollback(string $assetType, string $contentKey, int $actorId): array
    {
        $history = AssetGenerationRepository::versionHistory($assetType, $contentKey);
        $published = array_values(array_filter($history, fn($h) => $h['status'] === 'published'));
        if (count($published) < 2) {
            return ['ok' => false, 'error' => 'No previous published version to roll back to'];
        }

        // published[0] = current, published[1] = previous
        $prev = $published[1];

        // Deactivate current manifest entry
        AssetManifestRepository::deactivate($assetType, $contentKey);

        // Re-publish the previous draft's file (if it still exists)
        if ($prev['file_path'] && file_exists($prev['file_path'])) {
            $pub = AssetStorageService::publish(
                $prev['file_path'], $assetType, $contentKey, $prev['format']
            );
            AssetManifestRepository::upsert([
                'asset_type'    => $assetType,
                'content_key'   => $contentKey,
                'draft_id'      => $prev['id'],
                'relative_path' => $pub['relative_path'],
                'file_size'     => $pub['size'],
                'width'         => $pub['width'],
                'height'        => $pub['height'],
                'format'        => $prev['format'],
                'checksum'      => $pub['checksum'],
                'published_by'  => $actorId,
            ]);
        }

        AssetManifestService::rebuildManifestFile();

        return [
            'ok'                => true,
            'rolled_back_to'    => $prev['id'],
            'rolled_back_version'=> $prev['version_number'],
        ];
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private static function transition(int $draftId, string $newStatus, array $extra): array
    {
        $draft = AssetGenerationRepository::findDraft($draftId);
        if (!$draft) { return self::notFound(); }

        $allowed = self::allowedTransitions()[$draft['status']] ?? [];
        if (!in_array($newStatus, $allowed)) {
            return ['ok' => false, 'error' => "Cannot transition from {$draft['status']} to $newStatus"];
        }
        AssetGenerationRepository::transitionDraft($draftId, $newStatus, $extra);
        return ['ok' => true, 'draft' => AssetGenerationRepository::findDraft($draftId)];
    }

    private static function allowedTransitions(): array
    {
        return [
            'generated' => ['reviewed', 'rejected', 'archived'],
            'reviewed'  => ['approved', 'rejected', 'archived'],
            'approved'  => ['published', 'rejected', 'archived'],
            'published' => ['archived'],
            'rejected'  => [],
            'archived'  => [],
        ];
    }

    private static function notFound(): array
    {
        return ['ok' => false, 'error' => 'Draft not found'];
    }
}
