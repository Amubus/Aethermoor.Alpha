# Asset Quality Control System

## Overview

The Asset Quality Control system runs advisory checks on every generated image immediately after generation. Checks are **advisory only** — they never block generation or publication. Results appear as `warnings` in the generation response and are stored in the `asset_drafts.quality_warnings` column.

## Checks Performed

`AssetQualityService::check(assetType, filePath, inputs)` runs four checks:

### 1. File Size Check (`WARN_TINY_FILE`)

Verifies the saved PNG is at least 100 bytes. A file smaller than this indicates a corrupted or stub response.

### 2. Resolution Check (`WARN_LOW_RESOLUTION`)

Compares actual image dimensions against expected minimums per asset type:

| Asset Type | Expected Minimum |
|------------|-----------------|
| sprite | 64×64 |
| portrait | 256×256 |
| item_icon | 64×64 |
| equipment | 128×128 |
| monster | 256×256 |
| npc_art | 256×512 |
| boss_art | 512×512 |
| world | 128×128 |
| tile | 128×128 |

Warns if actual dimensions are below the expected minimum.

### 3. Format Check (`WARN_FORMAT`)

Verifies the file extension is `png` or `webp`. Other formats are flagged.

### 4. Transparency Check (`WARN_NO_TRANSPARENCY`)

For asset types that require a transparent background (sprite, item_icon, equipment, portrait, monster, npc_art, boss_art): samples the top-left corner pixel's alpha channel. If fully opaque (GD alpha = 0), warns that the background may not be transparent.

Only runs when PHP GD is available.

### 5. Naming Check (`WARN_NO_NAME` / `WARN_SHORT_NAME`)

Verifies that a `name` or `title` was provided in the generation inputs. Warns if missing or under 2 characters.

## Warning Format

```json
[
  {"code": "WARN_NO_TRANSPARENCY", "message": "Top-left corner pixel is fully opaque — background may not be transparent"},
  {"code": "WARN_LOW_RESOLUTION",  "message": "Expected 256×256, got 64×64"}
]
```

## Warning Codes Reference

| Code | Meaning |
|------|---------|
| `WARN_FILE_MISSING` | Asset file does not exist after save |
| `WARN_TINY_FILE` | File is suspiciously small (< 100 bytes) |
| `WARN_UNREADABLE_IMAGE` | Cannot read image dimensions with `getimagesize()` |
| `WARN_LOW_RESOLUTION` | Image dimensions below expected minimum |
| `WARN_FORMAT` | Unexpected file format (not png/webp) |
| `WARN_NO_TRANSPARENCY` | Top-left pixel is fully opaque |
| `WARN_NO_NAME` | No name in generation inputs |
| `WARN_SHORT_NAME` | Name is very short (< 2 characters) |
| `WARN_QC_ERROR` | Quality check itself threw an unexpected error |

## Advisory-Only Behavior

- If `AssetQualityService::check()` itself throws an exception, `AssetAuditService` catches it and adds a `WARN_QC_ERROR` warning instead of propagating the exception
- Warnings in the response do not prevent the draft from being published
- The reviewing admin sees warnings in the workspace and can decide whether to approve or reject based on them

## Future Checks

The quality system can be extended with additional checks without changing the audit flow:
- Duplicate detection (SHA-256 hash comparison against existing published assets)
- Style consistency checking (e.g., pixel art assets should not have smooth gradients)
- Category-specific validation (e.g., tile assets should be seamlessly tileable)
- Integration with external image quality APIs

Add new checks by appending to `AssetQualityService::check()` — they run automatically for all future generations.
