# Integration Tests (DB-backed)

These tests exercise the full playable loop against a **real MySQL database** and
therefore require a configured environment. They are kept separate from the unit
and validation suites (which run with no database).

## Prerequisites
1. A MySQL/MariaDB database (a disposable test schema is recommended).
2. `backend_php/config/config.php` present (run the installer against the test DB,
   or copy `config.example.php` and set env vars).
3. PHP 8.1+ with `pdo_mysql`.

## What to cover (the Phase 1 success loop)
Run as a scripted sequence (each step asserts the API/DB result):

1. **Register** a new account → 201 + token.
2. **Login** with the same credentials → token.
3. **Create character** (valid class) → 201; appears in `characters`.
4. **Load zone** → returns living monsters from `monster_spawns`.
5. **Move** within bounds → position persists; out-of-bounds/too-far rejected.
6. **Attack** a spawn until killed → XP/gold awarded, possible loot in `inventory`.
7. **Equip** a looted/owned weapon → row moves to `equipment`; combat damage rises.
8. **Gain XP / level up** → `characters.level` increments, hp refilled.
9. **Logout** → session row revoked; the old token now 401s.
10. **Login again & reload character** → all progress persisted.

## Suggested harness
A `php tests/integration/loop_test.php` script can drive the controllers directly
(constructing `Request` objects) or hit the HTTP API with `curl`. Because it
mutates the database, point it at a throwaway schema and truncate between runs.

> Status (Phase 1): the unit + validation suites are implemented and runnable
> (`php tests/run.php`). The DB-backed integration script is specified here but
> not yet automated — it is the first item of Phase 1 follow-up / Phase 2 entry.
