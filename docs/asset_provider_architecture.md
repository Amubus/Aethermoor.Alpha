# Asset Provider Architecture

## Overview

The Phase 5 asset generation platform introduces a dedicated provider abstraction layer for AI image generation, separate from and parallel to the Phase 4 text-content provider layer. Every image-generation provider — cloud APIs (OpenAI, Google), local servers (Stable Diffusion), and the built-in NullProvider stub — implements the same `AssetProviderInterface`, allowing the system to switch providers transparently.

## Core Interfaces and Classes

### `AssetProviderInterface`

Located at `src/AI/Asset/AssetProviderInterface.php`. Every provider must implement:

| Method | Description |
|--------|-------------|
| `providerKey(): string` | Unique identifier (`null`, `openai`, `google`, `local`) |
| `name(): string` | Human-readable display name |
| `generate(AssetRequest): AssetResponse` | Perform the actual image generation |
| `supportsCategory(string): bool` | Whether this provider handles the given asset type |
| `health(): array` | Live health check returning `{status, latency_ms, detail}` |
| `resolveModel(AssetRequest): string` | Determine the model to use for a given request |

### `AssetRequest`

Immutable value object (`src/AI/Asset/AssetRequest.php`) auto-generating its own UUID `jobKey`. Properties:

```
assetType, prompt, negativePrompt, style, width, height, model, metadata
```

### `AssetResponse`

Immutable value object (`src/AI/Asset/AssetResponse.php`). On success: `success=true`, `imageBase64` populated. On failure: use `AssetResponse::failure($msg, $providerKey)`.

Properties: `success, providerKey, model, imageBase64, imageUrl, format, width, height, costEstimate, generationMs, errorMessage, rawResponse`

### `AssetProviderRegistry`

Lazy-boot singleton at `src/AI/Asset/AssetProviderRegistry.php`. On first call to any method, `AssetProviderFactory::registerAll()` is triggered.

Key methods:
- `forCategory(string $category): AssetProviderInterface[]` — queries `asset_providers` DB table with `JSON_CONTAINS(capabilities, ?, "$")` ordered by `priority ASC`, returning only enabled providers
- `register(AssetProviderInterface)` — called by the factory
- `all(): array` — admin dashboard query, returns raw DB rows
- `setEnabled(string $providerKey, bool $enabled)` — requires admin level 3

### `AssetProviderFactory`

`src/AI/Asset/AssetProviderFactory.php` — registers all four built-in providers. API keys are read from `Bootstrap::$config['ai']` or environment variables (`OPENAI_API_KEY`, `GOOGLE_API_KEY`, `LOCAL_AI_URL`). Never stored in the repository.

## Provider Implementations

### `NullAssetProvider` (built-in stub)

Always enabled. Never calls any external API. Generates colored placeholder PNG images using PHP GD:

| Asset Type | Color |
|------------|-------|
| sprite | Blue (64,128,255) |
| portrait | Orange (255,128,64) |
| item_icon | Gold (255,215,0) |
| equipment | Silver (192,192,192) |
| monster | Red (200,50,50) |
| npc_art | Green (100,200,100) |
| boss_art | Purple (150,0,200) |
| world/tile | Earthy tones |

Falls back to a hardcoded 1×1 minimal PNG if PHP GD is unavailable.

### `OpenAIAssetProvider`

Uses DALL-E 3 via `https://api.openai.com/v1/images/generations`. Returns `b64_json`. Size selection: 1024×1024 (square or small), 1792×1024 (wide), 1024×1792 (tall). Cost: $0.04 standard, $0.08 HD sizes.

### `GoogleAssetProvider`

Uses Imagen 3 via `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict`. API key passed as query parameter. Returns `bytesBase64Encoded` from the first prediction. Aspect ratio mapped from requested width/height.

### `LocalAssetProvider`

Calls a local AUTOMATIC1111/Forge/ComfyUI Stable Diffusion WebUI at `POST /sdapi/v1/txt2img`. No API key required. Timeout: 300 seconds (local inference can be slow). Health check: `GET /sdapi/v1/progress`.

## Provider Selection Logic

`AssetAuditService::generate()` iterates `AssetProviderRegistry::forCategory()` in priority order. On failure it tries the next provider. First success wins; the draft is created for that provider's output.

## Health Monitoring

`AssetProviderHealthMonitor` (`src/AI/Asset/AssetProviderHealthMonitor.php`):
- `check(string $providerKey)` — live probe, writes result to `asset_providers.health_status`
- `checkAll()` — probes all enabled providers
- `status(string $providerKey)` — reads cached status from DB

## Usage Tracking

`AssetProviderUsageTracking` (`src/AI/Asset/AssetProviderUsageTracking.php`) upserts daily aggregates into `asset_provider_usage` (provider_key, asset_type, date, request_count, success_count, failure_count, total_cost). Query via `summary(providerKey, days)` or `totals(days)`.

## Database Schema

```sql
asset_providers (
  id, provider_key UNIQUE, name, is_enabled,
  capabilities JSON,          -- ["sprite","portrait","item_icon",...]
  priority,                   -- lower = preferred
  config_json JSON,           -- endpoint override (no secrets stored here)
  health_status ENUM,
  health_checked_at, created_at, updated_at
)

asset_provider_usage (
  id, provider_key, asset_type, date UNIQUE(provider_key,asset_type,date),
  request_count, success_count, failure_count, total_cost,
  created_at, updated_at
)
```

## Security

- API keys are never stored in the repository or the `asset_providers` table
- Keys are read from environment variables (`OPENAI_API_KEY`, `GOOGLE_API_KEY`) or `config.php` (gitignored)
- Enabling/disabling providers requires `admin_level >= 3` (superadmin)
- Health check and usage endpoints require `admin_level >= 2`

## Adding a New Provider

1. Implement `AssetProviderInterface` in `src/AI/Asset/Providers/MyProvider.php`
2. Register in `AssetProviderFactory::registerAll()` and `make()`
3. Insert a row into `asset_providers` with appropriate `capabilities` JSON
4. No changes needed to generators, audit service, or workspace
