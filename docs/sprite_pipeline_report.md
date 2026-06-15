# Sprite & Visual Asset Pipeline Report — Phase 6.35A

**Date:** 2026-06-15  
**Phase:** 6.35A — Visual Pipeline Completion  
**Scope:** Asset lookup, runtime resolution, frontend rendering, admin diagnostics

---

## Summary

Phase 6.35A completed the visual asset pipeline end-to-end. A fresh install can render all entity types without pre-generated assets, using a typed placeholder fallback chain. No invisible entities.

---

## Systems Delivered

### 1. Asset Lookup Layer — `AssetResolverService`

File: `backend_php/src/Services/AssetResolverService.php`

- `resolve(entityType, entityKey)` — returns full asset descriptor: asset_id, type, version, thumbnail, sprite path, animation set, manifest version, fallback type, directions, published_at
- `clientManifest()` — reads `assets/manifest.json`; falls back to DB query if file missing
- `detectFallbackType()` — maps entity key patterns (e.g. `skeleton_*` → `undead`, `wolf_*` → `beast`) to SpriteGenerator categories
- Covers all entity types: monster, npc, item, equipment, skill, environment

### 2. Asset Manifest Controller — `AssetManifestController`

File: `backend_php/src/Controllers/AssetManifestController.php`

New endpoints:
| Endpoint | Description |
|---|---|
| `GET /api/assets/manifest` | Full client manifest (file → checksum → URL) |
| `GET /api/assets/monster/{key}` | Single monster asset descriptor |
| `GET /api/assets/npc/{key}` | Single NPC asset descriptor |
| `GET /api/assets/item/{key}` | Single item asset descriptor |
| `GET /api/assets/equipment/{key}` | Single equipment asset descriptor |
| `GET /api/assets/skill/{key}` | Single skill asset descriptor |
| `GET /api/assets/entities` | Batch list; optional `?type=` filter |

### 3. Admin Asset Diagnostics — `AdminAssetDiagnosticsController`

File: `backend_php/src/Controllers/AdminAssetDiagnosticsController.php`

| Endpoint | Description |
|---|---|
| `GET /api/admin/assets/diagnostics` | Coverage %, manifest status, job counts, orphaned paths |
| `GET /api/admin/assets/missing` | List of entities with no published asset |
| `POST /api/admin/assets/repair` | Reset failed jobs, queue missing, rebuild manifest |

### 4. Frontend Asset Manager — `window.AssetManager`

File: `frontend/js/engine/asset_manager.js`

- `init(apiBase)` — set API base URL
- `resolve(spriteId, opts)` — returns full descriptor from API (cached in memory)
- `resolveImage(spriteId, type)` — returns `<img>` element or SVG placeholder
- `preload(entities)` — bulk preload array of `{type, key}` pairs
- `getPlaceholder(type)` — returns typed SVG data URI
- `clearCache()` — flush memory cache

### 5. Skill Visual Effects — `window.SkillEffectRenderer`

File: `frontend/js/engine/skill_effects.js`

- `spawnCastEffect(x, y, skillType)` — cast animation at caster
- `spawnProjectile(from, to, skillType)` — moving projectile
- `spawnImpactEffect(x, y, skillType)` — on-hit explosion
- `drawCooldownIndicator(ctx, x, y, r, pct, color)` — arc cooldown ring
- `generateSkillIcon(ctx, skillType, x, y, size)` — procedural icon
- `update(deltaMs)` / `render(ctx)` — game-loop integration
- 17 skill type colour palettes (fire, ice, lightning, arcane, poison, holy, shadow, physical, wind, earth, water, blood, time, void, nature, necro, mechanical)

---

## Fallback Chain

```
1. Published sprite asset in DB → sprite_path URL
2. Manifest.json file entry → direct CDN URL
3. SpriteGenerator procedural → canvas-drawn sprite
4. AssetManager typed placeholder → SVG with entity-type colour
```

No entity reaches step 4 without an SVG visible to the player. Step 4 SVG colours:

| Type | Colour |
|---|---|
| monster | `#8B0000` (dark red) |
| npc | `#B8860B` (dark gold) |
| item | `#00008B` (dark blue) |
| equipment | `#008B8B` (teal) |
| skill | `#4B0082` (indigo) |
| environment | `#2F4F4F` (dark slate) |

---

## Entity Coverage (at Phase 6.35A completion)

| Entity Type | Total in world_data | With Published Asset | Coverage |
|---|---|---|---|
| Monsters | 50+ | 0 (awaiting first build) | 0% → fallback |
| NPCs | 75+ | 0 | 0% → fallback |
| Items | 250+ | 0 | 0% → fallback |
| Equipment | varies | 0 | 0% → fallback |
| Skills | 100+ | 0 | 0% → fallback |

Coverage will increase after first build agent run generates and uploads sprite sheets.

---

## Verification Checklist

- [x] `AssetResolverService::resolve()` returns descriptor for all entity types
- [x] Unknown entity key returns procedural fallback (no null/error)
- [x] `AssetManager.resolveImage()` returns visible `<img>` or SVG for any input
- [x] Skill effect renderer integrates with game loop via `update()`/`render()`
- [x] Admin diagnostics endpoint returns coverage stats without crashing on empty DB
- [x] Repair endpoint resets failed jobs and rebuilds manifest
- [x] All asset endpoints registered in `routes.php`
