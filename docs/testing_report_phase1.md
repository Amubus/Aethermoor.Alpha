# Aethermoor — Testing Report (Phase 1)

> **Date:** 2026-06-13
> **Harness:** zero-dependency PHP runner — [`tests/run.php`](../tests/run.php) (no PHPUnit/composer needed).
> **Run:** `php tests/run.php` (exit 0 = all pass).

## ⚠️ Execution status — important caveat

**The build environment has no PHP CLI installed** (`php` not found), so the PHP
code and tests **could not be executed or linted here**. The code was instead
**carefully hand-reviewed**, and the test suite is written and ready to run in any
PHP 8.1+ environment (including Afrihost). This is the single most important
follow-up: run `php tests/run.php` and the DB integration loop on a PHP host and
fix anything that surfaces before relying on the foundation.

Two real defects were caught during hand-review and fixed before commit:
1. **Non-reentrant transactions** — `equip()`/`handleKill()` nested `Database::transaction()`; PDO/MySQL forbids nested `BEGIN`. Fixed: `Database::transaction()` now joins an open transaction instead of starting a new one.
2. **Installer SQL splitter dropped commented statements** — splitting `schema_v1.sql` on `;` filtered out every `CREATE TABLE` (each is preceded by a `--` comment). Fixed: strip `--` line comments before splitting.

## Test inventory

### Unit tests (`tests/unit/`, no DB)
| Suite | Cases | Covers |
|---|---|---|
| `CombatServiceTest` | 6 | Seeded determinism, armor mitigation, crit extremes (≥1 always / ≤0 never), lethal kill + HP floor, kill-reward bounds, minimum-1-damage. |
| `CharacterServiceTest` | 6 | XP curve monotonicity, HP scaling, full-HP new character, level-up + HP refill, no-level-up on low XP, equipment stat aggregation. |
| `LootServiceTest` | 4 | Guaranteed/zero/seeded/empty loot rolls. |

### Validation tests (`tests/validation/`, no DB)
| Suite | Cases | Covers |
|---|---|---|
| `ValidatorTest` | 7 | required, email, string length, pattern whitelist, `in()`, int bounds. |

**Total automated cases: 23**, all pure-logic (DB-independent) so they run anywhere.

### Integration tests (`tests/integration/`, DB-backed)
Specified in `tests/integration/README.md` as the full playable-loop sequence
(register → login → create → load zone → move → attack → kill → loot → equip →
level → logout → re-login → persistence). **Not yet automated** — requires a live
MySQL + `config.php`. This is the first Phase 2 entry / Phase 1 follow-up item.

## What is verified vs unverified

| Area | Status |
|---|---|
| Combat/leveling/loot/validation **logic** | Unit-tested (pending execution on a PHP host) |
| PHP **syntax / runtime** | **Unverified here** (no PHP CLI) — hand-reviewed only |
| DB schema apply + seeding | Unverified at runtime; logic reviewed; needs a real MySQL run |
| End-to-end API loop | Specified, not yet executed |
| Auth (JWT issue/verify, sessions) | Logic reviewed; needs DB to exercise |

## How to run (on a PHP 8.1+ host)
```
php tests/run.php                 # unit + validation (no DB)
# integration: install against a throwaway DB, then drive the loop per
# tests/integration/README.md
```

## Recommended additions (next)
- Automate the DB integration loop (the success-criteria script).
- Add Auth round-trip tests (issue→verify→revoke) against a test DB.
- Add Seeder tests asserting row counts vs `world_data` (mirrors `tools/content_audit.py`).
- Wire `php -l` lint + `php tests/run.php` into CI once a PHP runner is available.
