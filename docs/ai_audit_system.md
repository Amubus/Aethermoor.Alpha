# AI Generation Audit System

## Design Principle

No AI-generated content may become live without explicit administrator action. Every generation is recorded at creation time and every state transition is audited. The system is append-only from the perspective of audit history — transitions are recorded but original content is never silently overwritten.

## Database Tables

### `ai_generation_jobs`
One row per provider call. Recorded regardless of success or failure.

| Column | Type | Purpose |
|--------|------|---------|
| `id` | INT UNSIGNED PK | |
| `job_key` | CHAR(36) | UUID correlating with AIRequest.jobKey |
| `content_type` | ENUM | npc / quest / item / skill / lore |
| `provider_key` | VARCHAR | Which provider was called |
| `model` | VARCHAR | Resolved model name |
| `system_prompt` | TEXT | Full system prompt sent |
| `user_prompt` | TEXT | Full user prompt sent |
| `status` | ENUM | pending → completed / failed |
| `actor_id` | INT | Admin account that triggered generation |
| `tokens_in` | INT | Input tokens consumed |
| `tokens_out` | INT | Output tokens consumed |
| `cost_estimate` | DECIMAL(10,6) | Estimated USD cost |
| `generation_ms` | INT | Wall-clock latency |
| `error_message` | TEXT | Set on failure |
| `raw_response` | JSON | Full provider response (sanitized) |
| `generation_metadata` | JSON | temperature, max_tokens, mode |
| `completed_at` | DATETIME | |
| `created_at` | DATETIME | |

### `ai_generated_drafts`
One row per generated draft. Tracks the full review-to-publish lifecycle.

| Column | Type | Purpose |
|--------|------|---------|
| `id` | INT UNSIGNED PK | |
| `draft_key` | CHAR(36) | UUID for external reference |
| `job_id` | INT FK | Links to ai_generation_jobs |
| `content_type` | ENUM | npc / quest / item / skill / lore |
| `content_key` | VARCHAR | Set on publish (e.g. npc_key) |
| `title` | VARCHAR | Human-readable workspace title |
| `draft_data` | JSON | The generated content |
| `inputs_snapshot` | JSON | Original inputs (enables rollback) |
| `status` | ENUM | generated → reviewed → approved → published → archived / rejected |
| `version_number` | TINYINT | Increments on rollback |
| `parent_draft_id` | INT | FK to prior version (rollback chain) |
| `quality_warnings` | JSON | Advisory QC warnings from generation time |
| `reviewed_by` / `reviewed_at` / `review_notes` | | |
| `approved_by` / `approved_at` | | |
| `published_by` / `published_at` | | |
| `rejected_by` / `rejected_at` / `rejection_reason` | | |
| `created_at` / `updated_at` | | |

## State Machine

```
generated ──→ reviewed ──→ approved ──→ published ──→ archived
    │              │            │                         ↑
    └──→ rejected ←┘            └──→ rejected             │
              │                                           │
              └──────────────────────────────────────────→┘
```

Transitions are enforced in `AIAuditService::allowedTransitions()`. Any attempted invalid transition returns HTTP 422.

## Generation Flow

1. Admin calls `POST /api/admin/ai/generate/{type}` with inputs
2. Generator service builds `systemPrompt` + `userPrompt` from inputs
3. `AIAuditService::generate()` selects an enabled provider
4. Creates a `ai_generation_jobs` row (status = pending)
5. Calls `provider->generate(AIRequest)` → `AIResponse`
6. Updates job row (completed/failed, tokens, cost, latency)
7. Updates `ai_provider_usage` daily aggregate
8. Parses response JSON, runs advisory QC checks
9. Creates `ai_generated_drafts` row (status = generated)
10. Returns the full draft + job summary to the caller

On provider failure, failover to next enabled provider (by priority). If all fail, returns error — no draft is created.

## Audit Log Integration

Every state transition also calls `AuditRepository::log()`, writing to the shared `admin_audit_log` table with `action = 'ai.generate.{type}'`, `'ai.draft.reviewed.{type}'`, etc. This integrates Phase 4 events into the existing admin audit trail from Phase 2/3.

## Reading the Audit Trail

`GET /api/admin/ai/drafts/{id}` returns the full draft row including all audit timestamps, reviewer/approver IDs, job prompt/model/token details, and quality warnings. This single response provides the complete provenance of any piece of generated content.

`GET /api/admin/ai/history/{type}/{key}` returns the full version chain for a content item — all draft versions (including rollbacks), ordered by version number descending.

## Privacy & Retention

Prompts and raw provider responses are stored indefinitely (no automatic purge). Raw responses may contain generated text that is later rejected. Administrators should consult their data retention policy before extending this to production use with real user data in prompts.
