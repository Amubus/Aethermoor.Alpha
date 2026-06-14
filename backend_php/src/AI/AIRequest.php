<?php
namespace Aethermoor\AI;

/** Immutable value object passed to every provider. */
final class AIRequest
{
    public readonly string $jobKey;
    public readonly string $contentType;
    public readonly string $mode;           // 'text' | 'image'
    public readonly string $userPrompt;
    public readonly ?string $systemPrompt;
    public readonly string $model;
    public readonly float $temperature;
    public readonly int $maxTokens;
    public readonly array $metadata;

    public function __construct(
        string  $contentType,
        string  $userPrompt,
        string  $mode          = 'text',
        ?string $systemPrompt  = null,
        string  $model         = '',
        float   $temperature   = 0.8,
        int     $maxTokens     = 2048,
        array   $metadata      = []
    ) {
        $this->jobKey       = self::uuid4();
        $this->contentType  = $contentType;
        $this->mode         = $mode;
        $this->userPrompt   = $userPrompt;
        $this->systemPrompt = $systemPrompt;
        $this->model        = $model;
        $this->temperature  = max(0.0, min(2.0, $temperature));
        $this->maxTokens    = max(64, min(32768, $maxTokens));
        $this->metadata     = $metadata;
    }

    private static function uuid4(): string
    {
        return sprintf(
            '%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }
}
