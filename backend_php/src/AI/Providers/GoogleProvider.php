<?php
namespace Aethermoor\AI\Providers;

use Aethermoor\AI\AIProviderInterface;
use Aethermoor\AI\AIRequest;
use Aethermoor\AI\AIResponse;

final class GoogleProvider implements AIProviderInterface
{
    private const BASE_URL      = 'https://generativelanguage.googleapis.com/v1beta';
    private const TEXT_MODELS   = ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-1.0-pro'];
    private const IMAGE_MODELS  = ['imagen-3.0-generate-001'];
    private const DEFAULT_TEXT  = 'gemini-1.5-flash';

    private const COST_PER_1K_IN  = ['gemini-1.5-pro' => 0.00125, 'gemini-1.5-flash' => 0.000075];
    private const COST_PER_1K_OUT = ['gemini-1.5-pro' => 0.005,   'gemini-1.5-flash' => 0.0003];

    public function __construct(private readonly string $apiKey) {}

    public function providerKey(): string { return 'google'; }
    public function name(): string        { return 'Google Gemini'; }

    public function supportsCapability(string $capability): bool
    {
        return in_array($capability, ['text', 'image'], true);
    }

    public function resolveModel(AIRequest $request): string
    {
        if ($request->mode === 'image') {
            return self::IMAGE_MODELS[0];
        }
        return in_array($request->model, self::TEXT_MODELS, true)
            ? $request->model
            : self::DEFAULT_TEXT;
    }

    public function generate(AIRequest $request): AIResponse
    {
        if (empty($this->apiKey)) {
            return AIResponse::failure($this->providerKey(), '', 'Google API key not configured');
        }

        $model = $this->resolveModel($request);
        $start = $this->ms();

        try {
            if ($request->mode === 'image') {
                return AIResponse::failure($this->providerKey(), $model,
                    'Google Imagen requires separate SDK; use text generation only via this provider', $this->elapsed($start));
            }

            $parts = [];
            if ($request->systemPrompt) {
                $parts[] = ['text' => $request->systemPrompt . "\n\n" . $request->userPrompt];
            } else {
                $parts[] = ['text' => $request->userPrompt];
            }

            $payload = [
                'contents'          => [['parts' => $parts]],
                'generationConfig'  => [
                    'temperature' => $request->temperature,
                    'maxOutputTokens' => $request->maxTokens,
                ],
            ];

            $url = self::BASE_URL . "/models/{$model}:generateContent?key={$this->apiKey}";
            [$body, $http] = $this->post($url, $payload);

            if ($http !== 200) {
                $err = $body['error']['message'] ?? "HTTP $http";
                return AIResponse::failure($this->providerKey(), $model, $err, $this->elapsed($start), $body);
            }

            $text      = $body['candidates'][0]['content']['parts'][0]['text'] ?? '';
            $tokensIn  = $body['usageMetadata']['promptTokenCount'] ?? 0;
            $tokensOut = $body['usageMetadata']['candidatesTokenCount'] ?? 0;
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
        $url   = self::BASE_URL . "/models?key={$this->apiKey}";
        $ctx   = stream_context_create(['http' => ['timeout' => 10, 'ignore_errors' => true]]);
        @file_get_contents($url, false, $ctx);
        $ms   = $this->elapsed($start);
        $code = 0;
        foreach ((array)($http_response_header ?? []) as $h) {
            if (preg_match('#HTTP/\S+\s+(\d+)#', $h, $m)) { $code = (int)$m[1]; }
        }
        return $code === 200
            ? ['status' => 'healthy', 'latency_ms' => $ms, 'detail' => 'OK']
            : ['status' => 'down',    'latency_ms' => $ms, 'detail' => "HTTP $code"];
    }

    private function post(string $url, array $data): array
    {
        $ctx = stream_context_create([
            'http' => [
                'method'        => 'POST',
                'header'        => "Content-Type: application/json\r\n",
                'content'       => json_encode($data),
                'timeout'       => 60,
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

    private function cost(string $model, int $in, int $out): float
    {
        $ir = self::COST_PER_1K_IN[$model]  ?? 0.001;
        $or = self::COST_PER_1K_OUT[$model] ?? 0.002;
        return round(($in / 1000 * $ir) + ($out / 1000 * $or), 6);
    }

    private function ms(): float      { return microtime(true) * 1000; }
    private function elapsed(float $s): int { return (int)(microtime(true) * 1000 - $s); }
}
