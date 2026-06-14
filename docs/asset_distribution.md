# Aethermoor — Asset Distribution (Phase 2 · System 8d)

> **Status:** Specified. Implementation is Phase 3.

## Asset types

| Type | Format | Size (est.) | Delivery |
|---|---|---|---|
| UI textures / icons | PNG/WebP | Small (<5 MB total) | Bundled in client ZIP |
| Zone backgrounds | PNG/WebP | Medium (<20 MB) | On-demand CDN download |
| Character sprites | PNG sprite sheets | Medium | Bundled |
| Sound effects | OGG | Small (<10 MB) | Bundled |
| Music (ambient) | OGG | Large (>50 MB) | Optional CDN stream |
| Particle effects | JSON descriptor | Tiny | Bundled |

## Browser client (current)

Assets are served directly from `frontend/assets/` via Apache.
The browser caches them per standard HTTP cache headers.
No special asset pipeline is needed.

## Electron client (Phase 3)

```
client/assets/
  textures/
    ui/        — HUD, buttons, frames
    monsters/  — monster sprites
    zones/     — zone backgrounds
  sounds/
    sfx/       — combat, UI sounds
    music/     — ambient zone music (streamed)
  particles/   — particle effect descriptors
```

### Local asset cache

The Electron client caches downloaded assets in:
`app.getPath('userData')/asset-cache/`

On first run (or after a cache wipe), the launcher downloads required assets
from the CDN. Subsequent launches serve from the local cache.

### Asset manifest

The server provides an asset manifest for each version:

```json
{
  "version": "0.3.1",
  "assets": [
    {"path": "textures/monsters/goblin.png", "checksum": "sha256:...", "size": 12400},
    {"path": "sounds/sfx/sword_hit.ogg",     "checksum": "sha256:...", "size": 8200}
  ]
}
```

The launcher compares local checksums to the manifest and only downloads changed assets.

## CDN strategy for Afrihost

Afrihost shared hosting does not include a CDN. Options:
1. **Cloudflare free tier** — point `cdn.aethermoor.com` through Cloudflare; static
   files are served from edge. Zero cost for small traffic.
2. **Direct from hosting** — serve `downloads/assets/` via Apache. Works for low
   player counts; may be slow for large asset downloads.
3. **GitHub Releases** — host patch ZIPs and asset bundles as GitHub release artifacts.
   Free, reliable, and globally distributed.

Recommendation: **GitHub Releases** for patch ZIPs + **Cloudflare** for real-time
asset delivery.

## World data assets

`world_data/` JSON files are server-side only and never distributed to clients.
The client receives entity data through the API; raw content JSON is never exposed.
