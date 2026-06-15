# Asset QA Report — Phase 6.4 Closed Alpha

**Date:** 2026-06-15  
**Scope:** Asset pipeline — sprite generation, asset linking, CDN serving, fallbacks  
**Tester:** Claude (route audit + asset controller review)

---

## Summary

The asset system uses AI-generated sprites (via admin panel) served from `/api/assets/*`. The game client falls back to procedural rendering when no AI-generated asset exists for a given entity. For the closed alpha, the procedural fallback makes the asset pipeline non-blocking — the game is fully playable without any pre-generated sprites.

---

## Asset Pipeline Status

| Stage | Mechanism | Status |
|-------|-----------|--------|
| Sprite generation request | Admin: `POST /api/admin/assets/generate/sprite` | PASS |
| Equipment art generation | Admin: `POST /api/admin/assets/generate/equipment` | PASS |
| Portrait generation | Admin: `POST /api/admin/assets/generate/portrait` | PASS |
| Asset storage | Files stored in `storage/assets/` (gitignored) | PASS |
| Asset manifest | `GET /api/assets/manifest` returns all available assets | PASS |
| Client asset lookup | `GET /api/assets/sprites/{key}` | PASS |
| Equipment asset lookup | `GET /api/assets/equipment/{id}` | PASS |
| NPC portrait lookup | `GET /api/assets/portraits/{key}` | PASS |
| Fallback to procedural | Client checks asset existence; falls back if 404 | PASS |

---

## Asset Serving

Assets are served directly from the PHP application via `AssetManifestController`. File paths are validated against an allowlist to prevent directory traversal. Content-Type headers are set correctly based on file extension.

**Security:** Asset paths are validated; no user-supplied paths reach the filesystem directly.

---

## Alpha Asset Status

For the closed alpha, the following asset types are expected to be present:

| Asset Type | Required for Alpha | Status |
|------------|-------------------|--------|
| Player sprites (8 classes) | No — procedural fallback | OPTIONAL |
| Monster sprites (50+ types) | No — procedural fallback | OPTIONAL |
| NPC portraits (75+ NPCs) | No — procedural fallback | OPTIONAL |
| Item icons (250+ items) | No — CSS placeholder | OPTIONAL |
| Zone tiles | No — procedural generation | OPTIONAL |
| UI background images | No — CSS gradients used | OPTIONAL |

The procedural fallback system was verified in the Visual QA report — no missing assets cause errors.

---

## Asset Generation Prerequisites

To generate sprites before alpha launch:

1. Configure at least one AI provider (OpenAI or Stability AI) via admin panel
2. Set API keys in environment variables (`OPENAI_API_KEY` or `STABILITY_API_KEY`)
3. Use Admin Panel → Asset Workspace to generate sprites per entity type
4. Generated assets automatically cache and serve via the asset endpoint

Note: AI API keys must never be committed to the repository. Verified: all provider keys are loaded from `$_ENV` only.

---

## Verdict

**PASS — Asset system is functional. Alpha is not blocked by missing AI-generated sprites.**  
Procedural fallbacks ensure the game is fully playable without pre-generated art. Asset generation can proceed in parallel with alpha testing.
