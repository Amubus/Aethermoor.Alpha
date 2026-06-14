# AI Admin Workspace Manual

## Overview

The AI Workspace is the administrator's central hub for managing AI-generated content drafts from generation through to publication. It provides queue views, comparison tools, generation history, and a provider usage dashboard.

## Workspace Overview

```
GET /api/admin/ai/workspace
```

Returns:
- `queue_counts` — per content type, per status counts (e.g. `{npc: {generated: 3, reviewed: 1}}`)
- `provider_status` — current health of all registered providers

## Queue Views

```
GET /api/admin/ai/workspace/queue/{status}
  ?content_type=npc       (optional filter)
  ?limit=50               (default 50, max 200)
```

Valid statuses: `generated`, `reviewed`, `approved`, `published`, `rejected`, `archived`

Returns an array of draft summaries (id, title, content_type, status, provider, created_at).

## Draft Detail

```
GET /api/admin/ai/drafts/{id}
```

Returns the complete draft record including:
- All draft data fields
- Job provenance (provider, model, prompts, tokens, cost)
- Actor who triggered generation
- All review/approval/publish timestamps and actors
- Quality warnings from generation time

## Comparison View

```
GET /api/admin/ai/workspace/compare?a={draftIdA}&b={draftIdB}
```

Side-by-side comparison of two drafts of the **same content type**. Use this when you've rolled back a draft and want to compare the two versions before deciding which to approve.

Returns 422 if the two drafts are different content types.

## Version History

```
GET /api/admin/ai/history/{type}/{key}
```

Returns all draft versions ever created for a given content item (identified by content type + content key). Ordered by version number descending. Use this to trace the evolution of a piece of content from initial generation through rollbacks and edits.

## Generation History

```
GET /api/admin/ai/workspace/history
```

Returns recent `ai_generation_jobs` with provider, model, content type, status, token/cost summary.

## Provider Usage Dashboard

```
GET /api/admin/ai/workspace/providers
```

Returns:
- `health` — current health status of all providers
- `summary` — per-provider daily usage breakdown
- `totals` — cross-provider aggregate (total tokens, total cost)

## Workflow Actions

### Mark Reviewed

```
POST /api/admin/ai/drafts/{id}/review
{"notes": "Looks good — minor grammar edits made"}
```

### Approve

```
POST /api/admin/ai/drafts/{id}/approve
```

### Reject

```
POST /api/admin/ai/drafts/{id}/reject
{"reason": "Lore contradicts established timeline — regenerate"}
```

### Publish

```
POST /api/admin/ai/drafts/{id}/publish
```

The draft must be `approved` before this succeeds. Publishing writes the draft data to the appropriate live table (npc_templates, quests, etc.) and marks the draft `published`.

### Archive

```
POST /api/admin/ai/drafts/{id}/archive
```

Archives any non-archived draft without publishing it. Archived drafts cannot be transitioned further.

### Edit Draft Data

```
PUT /api/admin/ai/drafts/{id}
{"name": "New NPC Name", "dialogue": {...}}
```

Merges the provided fields into `draft_data`. Only available for drafts not yet published or archived.

### Rollback

```
POST /api/admin/ai/drafts/{id}/rollback
{"provider_key": "openai", "model": "gpt-4o"}  (optional overrides)
```

Re-generates content from the same inputs stored in `inputs_snapshot`. Creates a new draft with `version_number = old + 1` and `parent_draft_id` pointing to the original. The original draft is not changed.

## Permission Levels

| Action | Required admin_level |
|--------|---------------------|
| Generate / review / approve / reject / publish / archive / edit | 2 |
| Enable / disable providers | 3 (superadmin) |
