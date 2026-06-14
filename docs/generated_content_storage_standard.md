# Generated Content Storage Standard

## Design Goals

1. **Human readable** — every draft can be read by a developer or admin without special tooling
2. **Versioned** — every change is traceable; nothing is silently overwritten
3. **Auditable** — provenance is stored alongside the content
4. **Exportable** — content can be exported as JSON for backup or migration
5. **Importable** — content can be re-imported without losing metadata
6. **Future compatible** — the schema accommodates Phase 5+ asset types without redesign

## Storage Layer

All generated content lives in two database tables before publication:

| Table | Contains |
|-------|---------|
| `ai_generation_jobs` | One row per AI provider call (prompt, model, tokens, cost, raw response) |
| `ai_generated_drafts` | One row per draft (content, status, audit trail, version chain) |

After publication, content moves to its live table:

| Content Type | Live Table |
|-------------|-----------|
| npc | `npc_templates` |
| quest | `quests` |
| item | `item_templates` |
| skill | `skill_templates` |
| lore | `lore_entries` |

The draft record is not deleted on publication. It is marked `status = published` and retains the full audit trail.

## draft_data Format

The `draft_data` column is `JSON`. It contains exactly what the AI returned, parsed as a JSON object. If the AI returned unparseable text, the draft is stored as `{"raw_text": "..."}`. Admins can edit `draft_data` via `PUT /api/admin/ai/drafts/{id}` before publication.

The JSON structure for each content type is defined by the generator service and documented in each generator manual.

## inputs_snapshot Format

The `inputs_snapshot` column stores the original inputs as a JSON object. This serves two purposes:

1. **Audit trail** — exactly what parameters the admin provided to trigger this generation
2. **Rollback** — `AIAuditService::rollback()` reads `inputs_snapshot` to re-generate from identical inputs

The inputs are never normalized or stripped; they are stored exactly as received from the API request.

## Version Chain

```
Draft v1 (generated)
  │
  ├── rejected
  │
  └── Draft v2 (rollback, parent_draft_id → v1.id)
        │
        └── published
```

`version_number` increments on each rollback. `parent_draft_id` links to the previous version. This forms a linked list that can be traversed to reconstruct the full history of how a piece of content evolved.

## Export Format

To export all published content for a type:

```
GET /api/content/{type}   — returns published content in standard JSON
```

For backup or migration, the complete `ai_generated_drafts` table can be exported and re-imported. The `job_id` foreign key must be satisfied, so jobs must be exported first.

A suggested export structure for portability:

```json
{
  "export_version": "1.0",
  "export_date": "2026-06-14",
  "content_type": "npc",
  "records": [
    {
      "draft": { ...all draft fields... },
      "job":   { ...job fields (minus raw_response for size)... }
    }
  ]
}
```

## Quality Warnings Storage

`quality_warnings` is a JSON array of warning objects. Each object has `code`, `severity`, `message`. Warnings are written once at draft creation time and are not updated after that (editing draft data does not re-run QC unless explicitly requested via the `/qc` endpoint).

## Asset Storage (Phase 5+)

Generated images will be stored at:
```
storage/assets/generated/{content_type}/{content_key}.{ext}
```

The file path and the `visual_prompt` used to generate it will be stored in `draft_data`. On publication, assets are moved to `world_data/assets/` and registered in the client manifest.

## Retention Policy

- Jobs and drafts: retain indefinitely (no automatic purge)
- Raw provider responses: retained in `ai_generation_jobs.raw_response`
- Rejected and archived drafts: never automatically deleted

Administrators who need to purge old data should write a targeted SQL script rather than automated cleanup, to avoid accidentally deleting content that is referenced by version chains.

## Schema Migration Compatibility

The `ai_generated_drafts.draft_data` JSON column is schema-flexible. New fields can be added to the JSON structure at any time without a DB migration. Old drafts will simply be missing the new field, which is expected and handled by `?? null` fallbacks in the publisher services.

When a structural change to the `draft_data` format is needed (e.g. renaming a field), a migration script should update existing published records to the new format. Unpublished drafts with old formats can be left as-is or re-generated.
