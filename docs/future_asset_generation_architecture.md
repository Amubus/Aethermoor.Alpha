# Future Asset Generation Architecture

## Phase 5 Preview

Phase 4 establishes the generation infrastructure. Phase 5 extends it with AI-generated visual assets: sprite sheets, portraits, monster art, equipment icons, tile sets, map art, loading screens, class art, NPC art, and boss art.

**No architecture changes are required.** The Phase 4 provider layer was designed to support this from the outset.

## How Phase 5 Plugs In

### Provider Side

The `AIProviderInterface` already supports `mode = 'image'`. Any provider that returns `supportsCapability('image') = true` can generate images. The `NullProvider` declares both `text` and `image` capabilities and returns deterministic image stubs today, so integration tests already exercise the image path.

To add an image provider (e.g. DALL-E 3 via OpenAI, Imagen via Google):
1. The provider's `generate()` checks `$request->mode === 'image'` and routes to the image API endpoint.
2. Response populates `AIResponse::$imageUrl` or `AIResponse::$imageBase64`.
3. No changes to `AIAuditService`, `ProviderRegistry`, or the database schema.

### Asset Type Routing

Add a new content type (e.g. `sprite`, `portrait`, `icon`) to:
- `ai_providers.capabilities` ENUM or JSON array
- `AIRequest` content type validation
- A new generator service (e.g. `SpriteGeneratorService`) that builds the prompt from asset metadata

### Storage

Generated images should be stored in the game's asset pipeline, not in the database. The recommended flow:
1. `AIResponse::$imageBase64` → decode and write to `storage/assets/generated/{type}/{key}.png`
2. Store the file path in `ai_generated_drafts.draft_data` (alongside the visual_prompt used)
3. On publish, move the file to `world_data/assets/` and register it in the client manifest

### visual_prompt Field

Every text-mode generator that produces content with an associated visual (items, skills, NPCs) already includes a `visual_prompt` field in its JSON output. This prompt is stored in `draft_data` and will be directly usable by Phase 5 image generation without requiring any manual prompt writing.

Example from item generation:
```json
{
  "visual_prompt": "A dark steel axe with shadow wisps trailing from the blade, glowing runes on handle."
}
```

Phase 5 can retrieve this from the existing draft and call the image provider using it.

## Workflow Compatibility

The existing draft workflow (generated → reviewed → approved → published) works unchanged for image assets:
- Admin generates → sees the visual_prompt and can edit it
- Reviewer checks the generated image
- Approver signs off
- On publish, asset is copied to the live asset directory

The audit trail captures who prompted the image, which provider/model generated it, and when each approval was made — identical to text content.

## Capability Flags in DB

The `ai_providers` table has a `capabilities` JSON column. When Phase 5 providers are registered, their capability arrays simply include `'image'`:

```sql
INSERT INTO ai_providers (provider_key, name, capabilities, ...)
VALUES ('openai_image', 'OpenAI DALL-E 3', '["image"]', ...);
```

`ProviderRegistry::forCapability('image')` will then return only image-capable providers, and `AIAuditService` will route image generation requests to them automatically.

## Sprite Sheet Considerations

Sprite sheets require multiple related images (idle, walk, attack, death animations). Phase 5 should implement a `SpriteSheetGeneratorService` that:
1. Generates all required animation frames as a batch (one job per frame, or one job with a multi-image prompt)
2. Groups them under a shared `content_key` (e.g. `sprite_orc_warrior`)
3. Stores all frames in `draft_data` as an array

The existing version history and rollback system handles re-generating individual frames or the full sheet.

## Timeline

Phase 5 - AI Asset Generation is blocked until:
1. Phase 4 is tagged `phase-4-complete` (this phase)
2. Explicit Phase 5 approval is granted by the project owner
