<?php
namespace Aethermoor\AI\Providers;

use Aethermoor\AI\AIProviderInterface;
use Aethermoor\AI\AIRequest;
use Aethermoor\AI\AIResponse;

final class AnthropicProvider implements AIProviderInterface
{
    private const BASE_URL      = 'https://api.anthropic.com/v1';
    private const API_VERSION   = '2023-06-01';
    private const TEXT_MODELS   = [
        'claude-sonnet-4-6', 'claude-haiku-4-5-20251001',
        'claude-opus-4-8',   'claude-haiku-4-5',
    ];
    private const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

    private const COST_PER_1K_IN  = [
        'claude-opus-4-8'          => 0.015,
        'claude-sonnet-4-6'        => 0.003,
        'claude-haiku-4-5-20251001'=> 0.00025,
        'claude-haiku-4-5'         => 0.00025,
    ];
    private const COST_PER_1K_OUT = [
        'claude-opus-4-8'          => 0.075,
        'claude-sonnet-4-6'        => 0.015,
        'claude-haiku-4-5-20251001'=> 0.00125,
        'claude-haiku-4-5'         => 0.00125,
    ];

    public function __construct(private readonly string $apiKey) {}

    public function providerKey(): string { return 'anthropic'; }
    public function name(): string        { return 'Anthropic'; }

    public function supportsCapability(string $capability): bool
    {
        return $capability === 'text';
    }

    public function resolveModel(AIRequest $request): string
    {
        return in_array($request->model, self::TEXT_MODELS, true)
            ? $request->model
            : self::DEFAULT_MODEL;
    }

    public function generate(AIRequest $request): AIResponse
    {
        if (empty($this->apiKey)) {
            return AIResponse::failure($this->providerKey(), '', 'Anthropic API key not configured');
        }
        if ($request->mode !== 'text') {
            return AIResponse::failure($this->providerKey(), '', "Anthropic does not support mode '{$request->mode}'");
        }

        $model = $this->resolveModel($request);
        $start = $this->ms();

        try {
            $payload = [
                'model'      => $model,
                'max_tokens' => $request->maxTokens,
                'messages'   => [['role' => 'user', 'content' => $request->userPrompt]],
            ];
            if ($request->systemPrompt) {
                $payload['system'] = $request->systemPrompt;
            }

            [$body, $http] = $this->post('/messages', $payload);
            if ($http !== 200) {
                $err = $body['error']['message'] ?? "HTTP $http";
                return AIResponse::failure($this->providerKey(), $model, $err, $this->elapsed($start), $body);
            }

            $text      = $body['content'][0]['text'] ?? '';
            $tokensIn  = $body['usage']['input_tokens']  ?? 0;
            $tokensOut = $body['usage']['output_tokens'] ?? 0;
            $cost      = $this->cost($model, $tokensIn, $tokensOut);

            return new AIResponse(
                true, $this->providerKey(), $model,
                $text, null, null,
                $tokensIn, $tokensOut, $cost, $this->elapsed($start),
                null, $body
            );
        } catch (\Throwable $e) {
            return AIResponse::failure($this->providerKey(), $model, $e->getMessage(), $this->elapsed($start));
        }
    }

    public function health(): array
    {
        if (empty($this->apiKey)) {
            return ['status' => 'down', 'latency_ms' => 0, 'detail' => 'No API key configured'];
        }
        $start = $this->ms();
        [, $http] = $this->get('/models');
        $ms = $this->elapsed($start);
        return $http === 200
            ? ['status' => 'healthy', 'latency_ms' => $ms, 'detail' => 'OK']
            : ['status' => 'down',    'latency_ms' => $ms, 'detail' => "HTTP $http"];
    }

    private function post(string $path, array $data): array
    {
        $ctx = stream_context_create([
            'http' => [
                'method'        => 'POST',
                'header'        => "Content-Type: application/json\r\n"
                                 . "x-api-key: {$this->apiKey}\r\n"
                                 . "anthropic-version: " . self::API_VERSION . "\r\n",
                'content'       => json_encode($data),
                'timeout'       => 60,
                'ignore_errors' => true,
            ],
        ]);
        return $this->parseResponse(@file_get_contents(self::BASE_URL . $path, false, $ctx));
    }

    private function get(string $path): array
    {
        $ctx = stream_context_create([
            'http' => [
                'method'        => 'GET',
                'header'        => "x-api-key: {$this->apiKey}\r\n"
                                 . "anthropic-version: " . self::API_VERSION . "\r\n",
                'timeout'       => 10,
                'ignore_errors' => true,
            ],
        ]);
        return $this->parseResponse(@file_get_contents(self::BASE_URL . $path, false, $ctx));
    }

    private function parseResponse(?string $raw): array
    {
        $body = $raw ? (json_decode($raw, true) ?? []) : [];
        $code = 0;
        foreach ((array)($http_response_header ?? []) as $h) {
            if (preg_match('#HTTP/\S+\s+(\d+)#', $h, $m)) { $code = (int)$m[1]; }
        }
        return [$body, $code ?: 500];
    }

    private function cost(string $model, int $in, int $out): float
    {
        $ir = self::COST_PER_1K_IN[$model]  ?? 0.003;
        $or = self::COST_PER_1K_OUT[$model] ?? 0.015;
        return round(($in / 1000 * $ir) + ($out / 1000 * $or), 6);
    }

    private function ms(): float      { return microtime(true) * 1000; }
    private function elapsed(float $s): int { return (int)(microtime(true) * 1000 - $s); }
}
