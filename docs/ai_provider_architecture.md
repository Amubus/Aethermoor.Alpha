# AI Provider Architecture

## Overview

The provider layer abstracts all AI vendor APIs behind a single interface so that new providers can be added without touching any existing generation, audit, or workspace code.

## AIProviderInterface

Every provider implements `Aethermoor\AI\AIProviderInterface`:

```php
interface AIProviderInterface {
    public function providerKey(): string;             // 'openai', 'anthropic', etc.
    public function name(): string;                    // Human-readable name
    public function generate(AIRequest $r): AIResponse;
    public function supportsCapability(string $cap): bool;  // 'text', 'image'
    public function health(): array;                   // ['status', 'latency_ms', 'detail']
    public function resolveModel(AIRequest $r): string;
}
```

## Value Objects

**AIRequest** (immutable, `readonly` properties):
- `jobKey` — UUID generated internally on construction (audit correlation)
- `contentType` — npc | quest | item | skill | lore
- `mode` — 'text' | 'image'
- `userPrompt`, `systemPrompt`, `model`, `temperature`, `maxTokens`, `metadata`

**AIResponse** (immutable):
- `success`, `providerKey`, `model`, `text`, `imageUrl`, `imageBase64`
- `tokensIn`, `tokensOut`, `costEstimate`, `generationMs`
- `errorMessage`, `rawResponse`
- Static `AIResponse::failure(string $msg, string $providerKey): AIResponse`

## Registered Providers

| Key | Class | Capabilities | Notes |
|-----|-------|-------------|-------|
| `null` | NullProvider | text, image | Deterministic stub; all tests use this |
| `openai` | OpenAIProvider | text, image | GPT-4o / DALL-E; requires `OPENAI_API_KEY` |
| `anthropic` | AnthropicProvider | text | Claude Sonnet/Haiku; requires `ANTHROPIC_API_KEY` |
| `google` | GoogleProvider | text | Gemini; requires `GOOGLE_API_KEY` |
| `local` | LocalModelProvider | text | Ollama / LM Studio; configurable base URL |

All real providers are **disabled by default** in the DB. Enable each one via `PUT /api/admin/ai/providers/{key}/enabled` (requires admin_level 3).

## ProviderRegistry

Singleton. On boot, `ProviderFactory::registerAll()` reads keys from `Bootstrap::$config['ai']` and registers live instances. The registry is not populated until the first request that touches `ProviderFactory::registerAll()` (called by AI routes via Bootstrap or the Router middleware chain).

```php
ProviderRegistry::forCapability('text')   // returns enabled providers sorted by priority
ProviderRegistry::get('null')             // by key
ProviderRegistry::setEnabled('openai', true)
```

Priority is stored in `ai_providers.priority` (lower = tried first). The null provider ships with priority 0 so it is always tried first in the dev environment.

## Failover

`AIAuditService::generate()` iterates providers from `forCapability()` in priority order. On provider failure (network error, API error, `success = false`), it logs the error and continues to the next. Only when all providers fail does it return an error to the caller.

## Adding a New Provider

1. Create `src/AI/Providers/NewProvider.php` implementing `AIProviderInterface`.
2. Add a row to `ai_providers` with the new `provider_key`.
3. Register it in `ProviderFactory::registerAll()`.
4. Enable it via the API or DB.

No other code changes are needed.

## HTTP Client

All providers use PHP's built-in `file_get_contents` with `stream_context_create` for HTTP calls. This is intentional — shared hosting (Afrihost) does not guarantee the `curl` extension. The pattern:

```php
$ctx = stream_context_create(['http' => [
    'method'        => 'POST',
    'header'        => "Content-Type: application/json\r\nAuthorization: Bearer $key\r\n",
    'content'       => json_encode($payload),
    'ignore_errors' => true,
    'timeout'       => 60,
]]);
$raw = @file_get_contents($url, false, $ctx);
```

## ProviderHealthService

`ProviderHealthService::check(string $key)` calls the provider's `health()` method and writes the result to `ai_providers.health_status` (JSON). `checkAll()` checks every enabled provider. The health endpoint (`GET /api/admin/ai/providers/{key}/health`) reads from the live health check, not DB cache.

## ProviderUsageTracking

Writes daily aggregates to `ai_provider_usage`. One row per (provider_key, content_type, date). Uses `INSERT ... ON DUPLICATE KEY UPDATE` for atomic upserts. The workspace provider dashboard reads from this table.

## Configuration

```php
// config/config.php (gitignored) or environment variables
'ai' => [
    'openai_key'     => getenv('OPENAI_API_KEY')    ?: '',
    'anthropic_key'  => getenv('ANTHROPIC_API_KEY') ?: '',
    'google_key'     => getenv('GOOGLE_API_KEY')    ?: '',
    'local_base_url' => getenv('LOCAL_AI_URL')      ?: 'http://localhost:11434/v1',
],
```

Keys must NEVER be committed to the repository.
