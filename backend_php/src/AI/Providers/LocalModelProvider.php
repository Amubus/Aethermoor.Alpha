<?php
namespace Aethermoor\AI\Providers;

use Aethermoor\AI\AIProviderInterface;
use Aethermoor\AI\AIRequest;
use Aethermoor\AI\AIResponse;

/**
 * OpenAI-compatible local model provider (Ollama, LM Studio, Jan, etc.).
 * Connects to the /v1/chat/completions endpoint on localhost.
 */
final class LocalModelProvider implements AIProviderInterface
{
    private const DEFAULT_MODEL = 'llama3';

    public function __construct(private readonly string $baseUrl) {}

    public function providerKey(): string { return 'local'; }
    public function name(): string        { return 'Local Model'; }

    public function supportsCapability(string $capability): bool
    {
        return $capability === 'text';
    }

    public function resolveModel(AIRequest $request): string
    {
        return $request->model ?: self::DEFAULT_MODEL;
    }

    public function generate(AIRequest $request): AIResponse
    {
        if ($request->mode !== 'text') {
            return AIResponse::failure($this->providerKey(), '', "Local provider does not support '{$request->mode}' mode");
        }

        $model = $this->resolveModel($request);
        $start = $this->ms();

        try {
            $messages = [];
            if ($request->systemPrompt) {
                $messages[] = ['role' => 'system', 'content' => $request->systemPrompt];
            }
            $messages[] = ['role' => 'user', 'content' => $request->userPrompt];

            $payload = [
                'model'       => $model,
                'messages'    => $messages,
                'temperature' => $request->temperature,
                'max_tokens'  => $request->maxTokens,
                'stream'      => false,
            ];

            [$body, $http] = $this->post('/chat/completions', $payload);
            if ($http !== 200) {
                $err = $body['error']['message'] ?? "HTTP $http";
                return AIResponse::failure($this->providerKey(), $model, $err, $this->elapsed($start), $body);
            }

            $text      = $body['choices'][0]['message']['content'] ?? '';
            $tokensIn  = $body['usage']['prompt_tokens']     ?? 0;
            $tokensOut = $body['usage']['completion_tokens'] ?? 0;

            return new AIResponse(
                true, $this->providerKey(), $model,
                $text, null, null,
                $tokensIn, $tokensOut, 0.0, $this->elapsed($start),
                null, $body
            );
        } catch (\Throwable $e) {
            return AIResponse::failure($this->providerKey(), $model, $e->getMessage(), $this->elapsed($start));
        }
    }

    public function health(): array
    {
        $start = $this->ms();
        $ctx   = stream_context_create(['http' => ['timeout' => 5, 'ignore_errors' => true]]);
        @file_get_contents(rtrim($this->baseUrl, '/') . '/models', false, $ctx);
        $ms = $this->elapsed($start);
        $code = 0;
        foreach ((array)($http_response_header ?? []) as $h) {
            if (preg_match('#HTTP/\S+\s+(\d+)#', $h, $m)) { $code = (int)$m[1]; }
        }
        return $code === 200
            ? ['status' => 'healthy', 'latency_ms' => $ms, 'detail' => "Connected to {$this->baseUrl}"]
            : ['status' => 'down',    'latency_ms' => $ms, 'detail' => "Cannot reach {$this->baseUrl}"];
    }

    private function post(string $path, array $data): array
    {
        $url = rtrim($this->baseUrl, '/') . $path;
        $ctx = stream_context_create([
            'http' => [
                'method'        => 'POST',
                'header'        => "Content-Type: application/json\r\n",
                'content'       => json_encode($data),
                'timeout'       => 120,
                'ignore_errors' => true,
            ],
        ]);
        $raw  = @file_get_contents($url, false, $ctx);
        $body = $raw ? (json_decode($raw, true) ?? []) : [];
        $code = 0;
        foreach ((array)($http_response_header ?? []) as $h) {
            if (preg_match('#HTTP/\S+\s+(\d+)#', $h, $m)) { $code = (int)$m[1]; }
        }
        return [$body, $code ?: 500];
    }

    private function ms(): float      { return microtime(true) * 1000; }
    private function elapsed(float $s): int { return (int)(microtime(true) * 1000 - $s); }
}
