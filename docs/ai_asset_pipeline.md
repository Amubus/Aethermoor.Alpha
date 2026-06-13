# Aethermoor — AI Asset Pipeline (Architecture Only)

> **Status:** **Design only — not implemented in Phase 1.** Defines how visual
> assets may later be generated, with **mandatory versioning** and **no overwrites**.

## Goal
Optionally generate game art — **sprites, portraits, icons, tiles, props,
equipment, animations** — to replace the current placeholder sprites, while keeping
generation offline, versioned, and never destructive to existing assets.

## Principles
1. **Provider-agnostic** (same as the content pipeline): image providers are
   swappable adapters chosen by config (e.g. OpenAI Images, Stability, local
   Stable Diffusion). No lock-in.
2. **Offline batch generation**, never in the gameplay request path. Output is
   stored as static files served directly.
3. **Versioning is mandatory.** Every asset is written as a new immutable version;
   nothing is overwritten. A manifest maps logical asset id → current version.
4. **No asset overwrites** — a hard rule. Regeneration produces `v2`, `v3`, … and
   the manifest is updated; old versions remain.
5. **Deterministic provenance** — provider, model, prompt, seed, timestamp recorded.

## Abstraction layer
```
interface AssetProvider {
    generateImage(ImageSpec $spec): ImageResult    // bytes + metadata
    name(): string
}
```
Adapters: `OpenAIImageProvider`, `StabilityProvider`, `LocalDiffusionProvider`.
An `AssetGenerator` service composes prompts per asset type and writes versioned
files + manifest entries.

```
AssetGenerator
  ├─ AssetSpec (type: sprite|portrait|icon|tile|prop|equipment|animation)
  ├─ ProviderFactory -> AssetProvider (env-keyed)
  ├─ Versioned writer -> assets/generated/<type>/<id>/v<N>.png
  └─ manifest.json (logical id -> current version + provenance)
```

## Storage & serving
```
assets/
  generated/
    sprites/<id>/v1.png, v2.png, ...
    portraits/<id>/v1.png ...
    ...
  manifest.json        # {"sprite:forest_wolf": {"current":"v2","provider":...}}
```
The game client resolves an asset id → current version via the manifest, and falls
back to the existing placeholder system (`frontend/js/engine/assets.js`) when an
asset is missing — so the game always renders.

## Flow
```
admin/CLI batch
   -> AssetGenerator.build(spec per asset type)
   -> AssetProvider.generateImage()
   -> write assets/generated/<type>/<id>/v<N+1>.png  (NEVER overwrite)
   -> update manifest.json (new current version + provenance)
   -> optional human review/approve before flipping 'current'
```

## Config (env-only keys)
```
assets.provider   = openai|stability|local
assets.model      = <model id>
OPENAI_API_KEY / STABILITY_API_KEY (env)
assets.local.endpoint = http://localhost:7860
```

## Guardrails
- **Versioned, append-only** writes; the manifest is the only mutable pointer.
- **Provenance** per asset (provider/model/seed/prompt/time).
- **Cost/quantity caps** and **dry-run** mode.
- **Placeholder fallback** guarantees rendering when assets are absent.

## Relationship to Phase 1 sprite generation
Phase 1 keeps the existing client-side placeholder sprites. The replatform plan
(see `final_architecture.md` §9) pre-generates sprites to static files via JS or
PHP-GD; this AI pipeline is the **optional** higher-quality path layered on top of
that static-asset model — added later, honoring the versioning rules above.

## Not in scope for Phase 1
No provider adapters, generation code, or endpoints are built yet. This is the
contract future implementation must follow.
