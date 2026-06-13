# Aethermoor — Re-platform Feasibility Study (Phase 0.5 · Task 5)

> **Date:** 2026-06-13
> **Question:** For every major system, can it move to PHP/MySQL shared hosting,
> and how? Each is classified **KEEP / PORT / REBUILD / REMOVE** with reason,
> complexity, risk, estimated effort, and priority.
> **Builds on:** `system_audit.md`, `recovery_plan.md`, `content_inventory.md`.

## Classification key

- **KEEP** — usable as-is on the target (static assets, JSON content); minimal/no change.
- **PORT** — re-express proven Python logic in PHP with the same behavior; logic is the spec.
- **REBUILD** — redesign for the stateless/shared-host model (the Python design can't be ported 1:1).
- **REMOVE** — drop from the deployable product.

Complexity/Risk/Effort: **S / M / L / XL**. Priority: **P0** (needed for the
playable loop) → **P3** (later).

---

## Summary table

| System | Class | Complexity | Risk | Effort | Priority |
|---|---|---|---|---|---|
| `world_data/` content (JSON) | **KEEP** | S | Low | S | **P0** |
| Front-end game client (`frontend/`) | **KEEP**+repoint | M | Med | M | **P0** |
| Admin SPA (`admin/`) | **KEEP**+repoint | M | Med | M | P1 |
| Website (`website/`) | **KEEP**+repoint | S | Low | M | P2 |
| MySQL schema (from `models/`) | **PORT**→DDL | M | Med | M | **P0** |
| Config / secrets | **REBUILD** | S | Low | S | **P0** |
| App framework / router | **REBUILD** (PHP front controller) | M | Med | M | **P0** |
| Auth & sessions | **PORT** (sessions→DB) | M | High | L | **P0** |
| Character system | **PORT** | M | Med | L | **P0** |
| Combat (HTTP resolution) | **PORT** | L | High | L | **P0** |
| Items / inventory / loot | **PORT** | L | High | XL | **P0** |
| Procedural item generation | **PORT** | XL | High | XL | P1 |
| Skills & passive tree (~3,400 entities) | **PORT** | XL | High | XL | P1 |
| World / zones / navigation | **PORT** | M | Med | L | **P0** |
| Death / respawn | **PORT** | S | Low | M | **P0** |
| Realm simulation (spawns/events) | **REBUILD** (cron + lazy) | L | High | L | P1 |
| Real-time sync (WebSocket) | **REBUILD** (polling/SSE) | L | High | L | P1 |
| Economy (vendors/exchange/trade) | **PORT** (transactional) | L | High | L | P2 |
| Social (guild/friends/mail) | **PORT** | M | Med | M | P2 |
| Chat (`chat_server`) | **REBUILD** (poll) | M | Med | M | P2 |
| Activities (gather/fish/cook/pet/minion/housing) | **PORT** | M | Med | L | P2 |
| Quests / story / codex / challenges | **PORT** (consolidate dup APIs) | M | Med | L | P1 |
| Rift / endgame | **PORT** | M | Low | M | P3 |
| Admin API (38 endpoints) | **PORT** (realm-control→flags) | L | High | XL | P1 |
| Media uploads | **PORT** (harden) | M | High | M | P2 |
| Asset/sprite generation (Pillow) | **REBUILD** (JS/PHP-GD, static) | M | Med | M | P2 |
| Email (reset/verify/tickets) | **REBUILD** (PHP mail/SMTP) | S | Med | S | **P0** |
| Setup/installer (legacy PHP) | **REBUILD** (secure, self-locking) | M | High | M | **P0** |
| Dev/cheat endpoints (`dev.py`) | **REMOVE** (dev-only gate) | S | — | S | done¹ |
| Client compiler (`compiler.py`) | **REMOVE** | S | — | S | done¹ |
| Forum backend | **REBUILD** or **REMOVE** (descope) | M | Low | M | P3 |
| Client distribution (`downloads/`) | **REMOVE** | S | — | S | P3 |
| C# `Game/` stack | **REMOVE** (mine content first) | S | Low | S | P1 |
| Firefighting scripts (`fix_*`, `debug_*`) | **REMOVE** | S | — | S | P1 |

¹ Disabled in Phase 0.5 Task 1 (gated off in production); formal removal at port time.

---

## Detailed justifications (selected)

### KEEP — `world_data/` content
Already portable JSON (~4,400 entities). PHP reads with `json_decode`. **Reason:**
stack-agnostic and the most valuable asset. **Risk:** low — only the *consumers*
change. **Priority P0:** the playable loop needs classes, items, monsters, zones.

### PORT — MySQL schema
The ~58 SQLAlchemy models are an executable schema spec → translate to
`database/schema_v1.sql` (InnoDB, utf8mb4, indexes, FKs). **Risk:** type/῾index
fidelity. **P0:** everything persists here. Phase 1 ships a v1 subset (accounts,
characters, items, inventory, equipment, zones, monsters, skills, sessions, audit,
schema_version).

### PORT — Combat (highest-value P0 risk)
`engine/combat.py` + `elemental.py` resolve damage server-side. **Port to a pure
PHP `CombatService` with injectable RNG seed** so PHPUnit can assert parity against
Python outputs. **Risk:** high (math fidelity); **mitigation:** test vectors.

### PORT — Items / Skills (XL, defer depth to P1)
Items (sockets/affixes/rarity) and the skill system (1,820 gems, 1,362 passive
nodes, 120 keystones, 47 jewels) are the deepest subsystems. **Feasible** (pure
data + rules), but **XL effort**. For the Phase 1 playable loop, implement a
**minimal slice**: equip/unequip + basic stat items + XP/level; full procedural
generation and passive tree come in P1 proper.

### REBUILD — Real-time & realm simulation
WebSockets and always-on tick loops are impossible on shared hosting. Replace with
**AJAX polling** (`/api/world/state?since=`) + **cron** (`cron/tick.php`) + lazy
on-request resolution. **Reason:** host constraint, not preference. **Risk:** high
(behavioral change); acceptable for a browser game with modest real-time needs.

### REBUILD — Secure installer
Legacy installer was unauthenticated (now quarantined). New one: env validation,
DB setup, admin creation (bcrypt), version check, and **self-disable after install**.
**P0** — needed to stand up the database safely.

### REMOVE — C# `Game/`, compiler, dev cheats, distribution, firefighting scripts
No path to PHP shared hosting and/or security liabilities. **Mine `Game/Data` content
first** (already exported), then exclude `Game/` from deployment.

### REBUILD/REMOVE — Forum
No Python forum backend exists; only UI. **Decision needed:** build a small PHP forum
API later, or descope to "coming soon." Not required for the playable loop. Recommend
**descope for now** (P3).

---

## Feasibility verdict

**The re-platform is feasible.** Every system is either host-compatible already
(KEEP), faithfully portable (PORT — the majority), or has a clear shared-host
redesign (REBUILD — real-time, realm sim, installer, assets). Only genuinely
incompatible or unsafe pieces are REMOVE'd, and their content is preserved first.

**Critical path to a playable game (P0):** content (KEEP) → schema (PORT) → config
+ router + installer (REBUILD) → auth (PORT) → character/world/combat/inventory
(PORT, minimal slice) → front-end repoint (KEEP). This is exactly the Phase 1 scope.

**Biggest risks:** (1) combat & item/skill math fidelity → mitigate with parity
test vectors; (2) real-time UX change from push→poll → validate early; (3) economy
exploit safety → transactional MySQL with row locks. None are blockers.
