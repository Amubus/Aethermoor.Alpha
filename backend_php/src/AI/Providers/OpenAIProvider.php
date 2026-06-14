<?php
namespace Aethermoor\AI\Providers;

use Aethermoor\AI\AIProviderInterface;
use Aethermoor\AI\AIRequest;
use Aethermoor\AI\AIResponse;

final class OpenAIProvider implements AIProviderInterface
{
    private const BASE_URL = 'https://api.openai.com/v1';
    private const TEXT_MODELS  = ['gpt-4o', 'gpt-4o-mini', 'gpt-3.5-turbo'];
    private const IMAGE_MODELS = ['dall-e-3', 'dall-e-2'];
    private const DEFAULT_TEXT  = 'gpt-4o-mini';
    private const DEFAULT_IMAGE = 'dall-e-3';

    // Approximate cost per 1 k tokens (USD) — update when pricing changes
    private const COST_PER_1K_IN  = ['gpt-4o' => 0.0025, 'gpt-4o-mini' => 0.00015, 'gpt-3.5-turbo' => 0.0005];
    private const COST_PER_1K_OUT = ['gpt-4o' => 0.010,  'gpt-4o-mini' => 0.00060, 'gpt-3.5-turbo' => 0.0015];

    public function __construct(private readonly string $apiKey) {}

    public function providerKey(): string { return 'openai'; }
    public function name(): string        { return 'OpenAI'; }

    public function supportsCapability(string $capability): bool
    {
        return in_array($capability, ['text', 'image'], true);
    }

    public function resolveModel(AIRequest $request): string
    {
        if ($request->mode === 'image') {
            return in_array($request->model, self::IMAGE_MODELS, true)
                ? $request->model : self::DEFAULT_IMAGE;
        }
        return in_array($request->model, self::TEXT_MODELS, true)
            ? $request->model : self::DEFAULT_TEXT;
    }

    public function generate(AIRequest $request): AIResponse
    {
        if (empty($this->apiKey)) {
            return AIResponse::failure($this->providerKey(), '', 'OpenAI API key not configured');
        }

        $model = $this->resolveModel($request);
        $start = $this->ms();

        try {
            if ($request->mode === 'image') {
                return $this->generateImage($request, $model, $start);
            }
            return $this->generateText($request, $model, $start);
        } catch (\Throwable $e) {
            return AIResponse::failure($this->providerKey(), $model, $e->getMessage(), $this->elapsed($start));
        }
    }

    private function generateText(AIRequest $req, string $model, float $start): AIResponse
    {
        $messages = [];
        if ($req->systemPrompt) {
            $messages[] = ['role' => 'system', 'content' => $req->systemPrompt];
        }
        $messages[] = ['role' => 'user', 'content' => $req->userPrompt];

        $payload = [
            'model'       => $model,
            'messages'    => $messages,
            'temperature' => $req->temperature,
            'max_tokens'  => $req->maxTokens,
        ];

        [$body, $http] = $this->post('/chat/completions', $payload);
        if ($http !== 200) {
            $err = $body['error']['message'] ?? "HTTP $http";
            return AIResponse::failure($this->providerKey(), $model, $err, $this->elapsed($start), $body);
        }

        $text      = $body['choices'][0]['message']['content'] ?? '';
        $tokensIn  = $body['usage']['prompt_tokens'] ?? 0;
        $tokensOut = $body['usage']['completion_tokens'] ?? 0;
        $cost      = $this->cost($model, $tokensIn, $tokensOut);

        return new AIResponse(
            true, $this->providerKey(), $model,
            $text, null, null,
            $tokensIn, $tokensOut, $cost, $this->elapsed($start),
            null, $body
        );
    }

    private function generateImage(AIRequest $req, string $model, float $start): AIResponse
    {
        $payload = [
            'model'  => $model,
            'prompt' => $req->userPrompt,
            'n'      => 1,
            'size'   => '1024x1024',
        ];

        [$body, $http] = $this->post('/images/generations', $payload);
        if ($http !== 200) {
            $err = $body['error']['message'] ?? "HTTP $http";
            return AIResponse::failure($this->providerKey(), $model, $err, $this->elapsed($start), $body);
        }

        $imageUrl = $body['data'][0]['url'] ?? null;

        return new AIResponse(
            true, $this->providerKey(), $model,
            null, $imageUrl, null,
            0, 0, 0.04, $this->elapsed($start),
            null, $body
        );
    }

    public function health(): array
    {
        if (empty($this->apiKey)) {
            return ['status' => 'down', 'latency_ms' => 0, 'detail' => 'No API key configured'];
        }
        $start = $this->ms();
        [$body, $http] = $this->get('/models');
        $ms = $this->elapsed($start);
        if ($http === 200) {
            return ['status' => 'healthy', 'latency_ms' => $ms, 'detail' => 'OK'];
        }
        return ['status' => 'down', 'latency_ms' => $ms, 'detail' => "HTTP $http"];
    }

    private function post(string $path, array $data): array
    {
        return $this->http('POST', $path, $data);
    }

    private function get(string $path): array
    {
        return $this->http('GET', $path, []);
    }

    private function http(string $method, string $path, array $data): array
    {
        $ctx = stream_context_create([
            'http' => [
                'method'        => $method,
                'header'        => "Content-Type: application/json\r\nAuthorization: Bearer {$this->apiKey}\r\n",
                'content'       => $method === 'POST' ? json_encode($data) : null,
                'timeout'       => 60,
                'ignore_errors' => true,
            ],
        ]);
        $raw  = @file_get_contents(self::BASE_URL . $path, false, $ctx);
        $body = $raw ? (json_decode($raw, true) ?? []) : [];
        $code = 0;
        foreach ((array)($http_response_header ?? []) as $h) {
            if (preg_match('#HTTP/\S+\s+(\d+)#', $h, $m)) {
                $code = (int)$m[1];
            }
        }
        return [$body, $code ?: 500];
    }

    private function cost(string $model, int $in, int $out): float
    {
        $inRate  = self::COST_PER_1K_IN[$model]  ?? 0.002;
        $outRate = self::COST_PER_1K_OUT[$model] ?? 0.002;
        return round(($in / 1000 * $inRate) + ($out / 1000 * $outRate), 6);
    }

    private function ms(): float    { return microtime(true) * 1000; }
    private function elapsed(float $start): int { return (int)(microtime(true) * 1000 - $start); }
}
