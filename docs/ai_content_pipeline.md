# Aethermoor — AI Content Pipeline (Architecture Only)

> **Status:** **Design only — not implemented in Phase 1.** This defines the
> abstraction so content generation can be added later with **no provider lock-in**.

## Goal
Optionally generate/augment game content (quests, dialogue, item flavor, lore,
NPC personalities, monster descriptions) via LLMs, while keeping `world_data/` JSON
as the **source of truth** and all generation **reviewable, versioned, and offline**
from the request path.

## Principles
1. **Provider-agnostic.** A single interface; OpenAI / Anthropic / Google / local
   models are swappable adapters chosen by config — never hardcoded.
2. **Offline, not in the request path.** Generation runs as a CLI/admin tool, not
   during gameplay requests (shared-host execution limits + cost + latency).
3. **Human-in-the-loop.** Output is written to a staging area for review before it
   is promoted into `world_data/`. Never auto-publish.
4. **Deterministic provenance.** Every generated artifact records provider, model,
   prompt hash, and timestamp.
5. **No secrets in repo.** API keys live in env only (see credential_rotation_guide.md).

## Abstraction layer
```
interface ContentProvider {
    generate(PromptSpec $spec): GenerationResult   // text/JSON
    name(): string
}
```
Adapters: `OpenAIProvider`, `AnthropicProvider`, `GoogleProvider`, `LocalProvider`
(e.g. Ollama/llama.cpp HTTP). A `ProviderFactory` selects the adapter from
`config('ai.provider')`; a `ContentGenerator` service builds prompts from
**schema templates** (so output matches the `world_data` shape) and validates the
returned JSON against the target schema before staging.

```
ContentGenerator
  ├─ PromptTemplate (per content type: quest, dialogue, item, lore, npc, monster)
  ├─ ProviderFactory -> ContentProvider (env-keyed)
  ├─ SchemaValidator (validate against world_data shape)
  └─ Staging writer -> migration/ai_generated/<type>/<id>.json (+ provenance)
```

## Flow
```
admin/CLI request
   -> ContentGenerator.build(promptSpec from template + parameters)
   -> ContentProvider.generate()
   -> SchemaValidator.validate(result)            // reject malformed
   -> write to migration/ai_generated/ (staging) + provenance record
   -> human review (admin UI / diff)
   -> promote to world_data/ (explicit action) + content_audit re-run
```

## Config (env-only keys)
```
ai.provider          = openai|anthropic|google|local
ai.model             = <model id>
OPENAI_API_KEY / ANTHROPIC_API_KEY / GOOGLE_API_KEY  (env)
ai.local.endpoint    = http://localhost:11434   (for local)
```

## Guardrails
- **Rate/cost caps** per run; **dry-run** mode that only prints prompts.
- **Schema validation** rejects output that doesn't fit the content shape.
- **Provenance + versioning** so generated content is auditable and reversible.
- **Never overwrites** existing content; promotion is an explicit, reviewed step.

## Not in scope for Phase 1
No provider adapters, prompts, or endpoints are built yet. This document is the
contract that future implementation must honor.
