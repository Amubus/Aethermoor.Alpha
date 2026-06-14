# Asset Storage Standard

## Design Principles

1. **Human-readable** — directory and file names are meaningful without looking up IDs
2. **Auditable** — every file can be traced back to a generation job via `content_key`
3. **Future-proof** — adding new asset types requires no changes to the storage layout
4. **Filesystem-safe** — all keys use `[a-z0-9_-]` only, no path traversal characters
5. **Rollback-safe** — published files are replaced atomically; staging files are separate

## Directory Structure

```
C:\Aethermoor\
├── backend_php\
│   └── storage\
│       └── assets\                     ← staging area (gitignored)
│           ├── sprites\
│           │   └── {draftKey}.png      ← hex key, 24 chars
│           ├── portraits\
│           ├── items\
│           ├── equipment\
│           ├── monsters\
│           ├── npcs\
│           ├── bosses\
│           ├── world\
│           └── tiles\
│
└── world_data\
    └── assets\                         ← published, game-accessible
        ├── manifest.json
        ├── sprites\
        │   └── {contentKey}.png        ← e.g. sprite_warrior_idle_south.png
        ├── portraits\
        ├── items\
        ├── equipment\
        ├── monsters\
        ├── npcs\
        ├── bosses\
        ├── world\
        ├── tiles\
        └── patches\
            └── v1.2.0\
                ├── manifest.json
                └── sprites\...
```

## File Naming

### Staging Files

Format: `{draftKey}.{format}` where `draftKey` is 24 random hex characters.

Example: `a1b2c3d4e5f6g7h8i9j0k1l2.png`

Staging files are ephemeral — deleted after publish or rejection.

### Published Files

Format: `{contentKey}.{format}` where `contentKey` is the game entity's canonical identifier.

Examples:
```
sprite_warrior_idle_south.png
sprite_warrior_walk_east.png
portrait_elder_mira.png
icon_iron_sword.png
equip_chain_mail.png
monster_goblin_scout.png
npc_art_blacksmith_joe.png
world_building_inn.png
world_tile_stone_floor.png
```

### Content Key Convention

`{assetType}_{entityKey}[_{variant}][_{direction}]`

| Asset Type | Key Format | Example |
|------------|-----------|---------|
| sprite | `sprite_{entity}_{variant}_{direction}` | `sprite_warrior_idle_south` |
| portrait | `portrait_{entity}` | `portrait_elder_mira` |
| item_icon | `icon_{item_key}` | `icon_iron_sword` |
| equipment | `equip_{item_key}` | `equip_chain_mail` |
| monster | `monster_{entity_key}` | `monster_goblin_scout` |
| npc_art | `npc_art_{entity_key}` | `npc_art_blacksmith_joe` |
| boss_art | `boss_art_{entity_key}` | `boss_art_goblin_king` |
| world | `world_{category}_{name_key}` | `world_building_inn` |
| tile | `world_tile_{name_key}` | `world_tile_stone_floor` |

## Formats

All assets are stored as **PNG** by default. WebP is supported but not required by any current provider. PNG is used because:
- Lossless compression preserves pixel art quality
- Universal alpha channel support
- No license restrictions
- Supported by PHP GD (used by NullProvider)

## Relative Paths in Manifest

The `asset_manifest` table stores `relative_path` relative to `world_data/`. This makes the manifest portable — different environments can mount `world_data/` at different absolute paths.

Example: `assets/sprites/sprite_warrior_idle_south.png`

## Version Coexistence

When a new version of a `content_key` is published, the previous published file is overwritten (same filename). The previous version's data is preserved in the `asset_drafts` table with `status = 'archived'`. A rollback restores the previous version's file content but does not rename the published file.

This means the filesystem always holds exactly one copy of each published asset — no version suffixes in filenames.

## Storage Size Estimates

| Asset Type | Size per file | 100 assets |
|------------|--------------|-----------|
| sprite (64×64 PNG) | ~2 KB | ~200 KB |
| portrait (256×256 PNG) | ~30 KB | ~3 MB |
| item_icon (64×64 PNG) | ~2 KB | ~200 KB |
| equipment (128×128 PNG) | ~8 KB | ~800 KB |
| monster (256×256 PNG) | ~30 KB | ~3 MB |
| world (256×256 PNG) | ~40 KB | ~4 MB |

A fully-populated game with 500 entities × average 3 assets each ≈ 50–100 MB total published asset storage.

## Security

- `storage/assets/` is outside `public/` — not web-accessible
- `world_data/` may be served statically or via the game client; it does not contain secrets
- File paths constructed in `AssetStorageService` use `DIRECTORY_SEPARATOR` and sanitize `content_key` via DB storage (not user-controlled at the filesystem level)
- `content_key` values should match `[a-z0-9_-]+` enforced at the API layer
