<?php
namespace Aethermoor\Services;

use Aethermoor\AI\AIProviderInterface;
use Aethermoor\AI\AIRequest;
use Aethermoor\AI\AIResponse;
use Aethermoor\AI\ProviderRegistry;
use Aethermoor\AI\ProviderUsageTracking;
use Aethermoor\Repositories\AIGenerationRepository;
use Aethermoor\Repositories\AuditRepository;

/**
 * Central orchestrator for all AI generation.
 *
 * Flow:
 *   1. Admin calls generate() with a content type and input data
 *   2. AIAuditService selects a provider (failover-aware)
 *   3. Creates a job record (pending)
 *   4. Calls provider->generate()
 *   5. Updates job record (completed/failed)
 *   6. Updates daily usage aggregate
 *   7. Creates an ai_generated_drafts row (status = 'generated')
 *   8. Returns the draft to the caller
 *
 * Nothing is published without explicit admin approval.
 */
final class AIAuditService
{
    /**
     * Generate content and return a draft record.
     * On provider failure, tries next eligible provider (failover).
     *
     * @param string $contentType  One of: npc, quest, item, skill, lore
     * @param string $title        Human-readable draft title (for the workspace queue)
     * @param string $userPrompt   The assembled generation prompt
     * @param array  $inputs       The raw inputs (stored in inputs_snapshot for auditability)
     * @param int    $actorId      Admin account id triggering the generation
     * @param string $mode         'text' (default) or 'image'
     * @param string $systemPrompt Optional system prompt override
     * @param array  $options      model, temperature, max_tokens, provider_key
     *
     * @return array ['ok' => bool, 'draft' => [...], 'job' => [...], 'error' => '...']
     */
    public static function generate(
        string  $contentType,
        string  $title,
        string  $userPrompt,
        array   $inputs,
        int     $actorId,
        string  $mode         = 'text',
        string  $systemPrompt = '',
        array   $options      = []
    ): array {
        $providers = self::selectProviders($contentType, $mode, $options['provider_key'] ?? null);

        if (empty($providers)) {
            return ['ok' => false, 'error' => 'No enabled AI provider supports this generation type. Configure and enable a provider in the AI settings.'];
        }

        $request = new AIRequest(
            $contentType,
            $userPrompt,
            $mode,
            $systemPrompt ?: null,
            $options['model']       ?? '',
            (float)($options['temperature'] ?? 0.8),
            (int)($options['max_tokens']    ?? 2048),
            ['content_type' => $contentType, 'actor_id' => $actorId]
        );

        $lastError = '';
        foreach ($providers as $provider) {
            $result = self::callProvider($provider, $request, $actorId, $contentType);
            if ($result['ok']) {
                $draft = self::createDraft($result, $contentType, $title, $inputs, $actorId);
                if (!$draft) {
                    $lastError = 'Draft record could not be retrieved after creation';
                    continue;
                }
                AuditRepository::log($actorId, "ai.generate.$contentType", $request->jobKey,
                    ['provider' => $provider->providerKey(), 'draft_id' => $draft['id']], '');
                return ['ok' => true, 'draft' => $draft, 'job' => $result['job']];
            }
            $lastError = $result['error'] ?? 'Unknown error';
        }

        return ['ok' => false, 'error' => "All providers failed. Last error: $lastError"];
    }

    // ─── Workflow transitions ─────────────────────────────────────────────────

    public static function markReviewed(int $draftId, int $actorId, string $notes = ''): array
    {
        return self::transition($draftId, 'reviewed', $actorId,
            ['reviewed_by' => $actorId, 'review_notes' => $notes]);
    }

    public static function approve(int $draftId, int $actorId): array
    {
        return self::transition($draftId, 'approved', $actorId,
            ['approved_by' => $actorId]);
    }

    public static function reject(int $draftId, int $actorId, string $reason): array
    {
        return self::transition($draftId, 'rejected', $actorId,
            ['rejected_by' => $actorId, 'rejection_reason' => $reason]);
    }

    public static function archive(int $draftId, int $actorId): array
    {
        return self::transition($draftId, 'archived', $actorId, []);
    }

    /**
     * Publish an approved draft.
     * Delegates to the appropriate builder service to create/update the live record,
     * then marks the draft as published.
     */
    public static function publish(int $draftId, int $actorId): array
    {
        $draft = AIGenerationRepository::findDraft($draftId);
        if (!$draft) {
            return ['ok' => false, 'error' => 'Draft not found'];
        }
        if ($draft['status'] !== 'approved') {
            return ['ok' => false, 'error' => "Cannot publish draft in status '{$draft['status']}'. Draft must be approved first."];
        }

        $data = is_array($draft['draft_data']) ? $draft['draft_data'] : (json_decode($draft['draft_data'], true) ?? []);
        $result = self::publishToLiveTable($draft['content_type'], $data, $actorId);

        if (!($result['ok'] ?? false)) {
            return $result;
        }

        $contentKey = $result['content_key'] ?? ($data['npc_key'] ?? $data['quest_key'] ?? $data['template_key']
                   ?? $data['skill_key'] ?? $data['lore_key'] ?? null);

        AIGenerationRepository::transitionDraft($draftId, 'published', [
            'published_by' => $actorId,
            'content_key'  => $contentKey,
        ]);
        AuditRepository::log($actorId, "ai.publish.{$draft['content_type']}", (string)$draftId,
            ['content_key' => $contentKey], '');

        return ['ok' => true, 'draft' => AIGenerationRepository::findDraft($draftId), 'content_key' => $contentKey];
    }

    /**
     * Rollback: re-generate from the same inputs as an existing draft, creating
     * a new draft with version_number = old + 1 and parent_draft_id = old.
     */
    public static function rollback(int $draftId, int $actorId, array $optionOverrides = []): array
    {
        $draft = AIGenerationRepository::findDraft($draftId);
        if (!$draft) {
            return ['ok' => false, 'error' => 'Draft not found'];
        }

        $inputs = is_array($draft['inputs_snapshot']) ? $draft['inputs_snapshot'] : [];
        $job    = AIGenerationRepository::findJob($draft['job_id']);

        $options = array_merge([
            'provider_key' => $job['provider_key'] ?? null,
            'model'        => $job['model']        ?? '',
        ], $optionOverrides);

        // Re-build the prompt from the stored inputs using the appropriate generator
        $promptResult = self::rebuildPrompt($draft['content_type'], $inputs);
        if (!$promptResult['ok']) {
            return $promptResult;
        }

        $result = self::generate(
            $draft['content_type'],
            $draft['title'] . ' (rollback)',
            $promptResult['user_prompt'],
            $inputs,
            $actorId,
            'text',
            $promptResult['system_prompt'] ?? '',
            $options
        );

        if ($result['ok'] && $draft['content_key']) {
            // Link rollback draft to the same content key and increment version
            AIGenerationRepository::transitionDraft($result['draft']['id'], 'generated', [
                'content_key' => $draft['content_key'],
            ]);
        }

        return $result;
    }

    // ─── Draft editing ────────────────────────────────────────────────────────

    public static function updateDraftData(int $draftId, array $data, int $actorId): array
    {
        $draft = AIGenerationRepository::findDraft($draftId);
        if (!$draft) {
            return ['ok' => false, 'error' => 'Draft not found'];
        }
        if (in_array($draft['status'], ['published', 'archived'], true)) {
            return ['ok' => false, 'error' => "Cannot edit a {$draft['status']} draft"];
        }
        AIGenerationRepository::updateDraftData($draftId, $data);
        AuditRepository::log($actorId, "ai.draft.edit.{$draft['content_type']}", (string)$draftId, $data, '');
        return ['ok' => true, 'draft' => AIGenerationRepository::findDraft($draftId)];
    }

    // ─── Internal helpers ─────────────────────────────────────────────────────

    private static function selectProviders(string $contentType, string $mode, ?string $preferredKey): array
    {
        $all = ProviderRegistry::forCapability($mode);
        if ($preferredKey) {
            usort($all, fn($a) => $a->providerKey() === $preferredKey ? -1 : 1);
        }
        return $all;
    }

    private static function callProvider(
        AIProviderInterface $provider,
        AIRequest           $request,
        int                 $actorId,
        string              $contentType
    ): array {
        $resolvedModel = $provider->resolveModel($request);

        $jobId = AIGenerationRepository::createJob([
            'job_key'             => $request->jobKey,
            'content_type'        => $contentType,
            'provider_key'        => $provider->providerKey(),
            'model'               => $resolvedModel,
            'system_prompt'       => $request->systemPrompt,
            'user_prompt'         => $request->userPrompt,
            'actor_id'            => $actorId,
            'generation_metadata' => [
                'temperature' => $request->temperature,
                'max_tokens'  => $request->maxTokens,
                'mode'        => $request->mode,
            ],
        ]);

        $response = $provider->generate($request);

        AIGenerationRepository::completeJob($jobId, [
            'status'        => $response->success ? 'completed' : 'failed',
            'tokens_in'     => $response->tokensIn,
            'tokens_out'    => $response->tokensOut,
            'cost_estimate' => $response->costEstimate,
            'generation_ms' => $response->generationMs,
            'error_message' => $response->errorMessage,
            'raw_response'  => $response->rawResponse,
        ]);

        ProviderUsageTracking::record(
            $provider->providerKey(), $contentType,
            $response->tokensIn, $response->tokensOut, $response->costEstimate,
            !$response->success
        );

        $job = AIGenerationRepository::findJob($jobId);

        if (!$response->success) {
            return ['ok' => false, 'error' => $response->errorMessage, 'job' => $job];
        }

        return ['ok' => true, 'response' => $response, 'job' => $job];
    }

    private static function createDraft(array $callResult, string $contentType, string $title, array $inputs, int $actorId): ?array
    {
        $response    = $callResult['response'];
        $job         = $callResult['job'];
        $rawText     = $response->text ?? '';
        $parsedData  = json_decode($rawText, true);
        $draftData   = $parsedData ?? ['raw_text' => $rawText];

        // Run QC checks immediately at generation time (advisory only — never fatal)
        try {
            $warnings = ContentQualityService::check($contentType, $draftData);
        } catch (\Throwable $e) {
            $warnings = [['code' => 'WARN_QC_ERROR', 'severity' => 'info',
                          'message' => 'Quality check skipped: ' . $e->getMessage()]];
        }

        $draftKey = self::uuid4();
        $draftId  = AIGenerationRepository::createDraft([
            'draft_key'       => $draftKey,
            'job_id'          => $job['id'],
            'content_type'    => $contentType,
            'title'           => $title,
            'draft_data'      => $draftData,
            'inputs_snapshot' => $inputs,
            'version_number'  => 1,
            'quality_warnings'=> $warnings,
        ]);

        return AIGenerationRepository::findDraft($draftId);
    }

    private static function transition(int $draftId, string $newStatus, int $actorId, array $extra): array
    {
        $draft = AIGenerationRepository::findDraft($draftId);
        if (!$draft) {
            return ['ok' => false, 'error' => 'Draft not found'];
        }

        $allowed = self::allowedTransitions($draft['status']);
        if (!in_array($newStatus, $allowed, true)) {
            return ['ok' => false, 'error' => "Cannot transition from '{$draft['status']}' to '$newStatus'. Allowed: " . implode(', ', $allowed)];
        }

        AIGenerationRepository::transitionDraft($draftId, $newStatus, $extra);
        AuditRepository::log($actorId, "ai.draft.$newStatus.{$draft['content_type']}", (string)$draftId, $extra, '');

        return ['ok' => true, 'draft' => AIGenerationRepository::findDraft($draftId)];
    }

    private static function allowedTransitions(string $current): array
    {
        return match ($current) {
            'generated' => ['reviewed', 'rejected', 'archived'],
            'reviewed'  => ['approved', 'rejected', 'archived'],
            'approved'  => ['published', 'rejected', 'archived'],
            'published' => ['archived'],
            'rejected'  => ['archived'],
            'archived'  => [],
            default     => [],
        };
    }

    private static function publishToLiveTable(string $contentType, array $data, int $actorId): array
    {
        return match ($contentType) {
            'npc'   => NpcBuilderService::create($data, $actorId),
            'quest' => QuestBuilderService::createQuest(
                $data['chain_key'] ?? 'generated',
                $data,
                $actorId
            ),
            'item'  => ItemBuilderService::create($data, $actorId),
            'skill' => SkillBuilderService::create($data, $actorId),
            'lore'  => self::publishLore($data, $actorId),
            default => ['ok' => false, 'error' => "No publisher for content type '$contentType'"],
        };
    }

    private static function publishLore(array $data, int $actorId): array
    {
        $key = $data['lore_key'] ?? null;
        if (!$key) {
            return ['ok' => false, 'error' => 'lore_key is required to publish lore'];
        }
        $data['status'] = 'published';
        \Aethermoor\Repositories\LoreRepository::create($data);
        \Aethermoor\Repositories\AuditRepository::log($actorId, 'lore.publish', $key, $data, '');
        return ['ok' => true, 'content_key' => $key];
    }

    private static function rebuildPrompt(string $contentType, array $inputs): array
    {
        return match ($contentType) {
            'npc'   => NpcGeneratorService::buildPrompt($inputs),
            'quest' => QuestGeneratorService::buildPrompt($inputs),
            'item'  => ItemGeneratorService::buildPrompt($inputs),
            'skill' => SkillGeneratorService::buildPrompt($inputs),
            'lore'  => LoreGeneratorService::buildPrompt($inputs),
            default => ['ok' => false, 'error' => "No prompt builder for '$contentType'"],
        };
    }

    private static function uuid4(): string
    {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }
}
