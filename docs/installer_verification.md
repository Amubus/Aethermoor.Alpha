# Aethermoor — Installer Verification (Phase 1.5 · Task 2)

> **Date:** 2026-06-14
> **Method:** Repeated clean-state installs against a real MariaDB 12.3 + PHP 8.3.
> **Outcome:** ✅ Installer works from scratch; **3 real bugs found and fixed**.

## Procedure (clean state)
1. `DROP DATABASE aethermoor; CREATE DATABASE aethermoor ...` (empty DB).
2. Remove generated `backend_php/config/config.php` and `install.lock`.
3. Create the install token file `backend_php/config/INSTALL_TOKEN`.
4. Run `php setup/install.php --token=... --db-... --admin-...`.

## What was verified (final, passing run)
| Step | Result |
|---|---|
| Environment check (PHP/ext) | PASS |
| DB connection (operator creds) | PASS — `Connected.` |
| **Schema creation** | PASS — `Schema applied (18 statements)` |
| **Migrations** | PASS — `Migration applied: v2_bug_tracking.sql`; `schema_version` rows 1 & 2 |
| **Seed content** | PASS — item_templates **58**, zones **12**, monster_templates **50**, skill_templates **86**, monster_spawns **82** |
| Starter zone populated | PASS — `whispering_woods` exists, **10** live spawns |
| **Admin account creation** | PASS — `admin_level=3`, bcrypt |
| **JWT secret generation** | PASS — random 32-byte hex written to `config.php` |
| **Configuration generation** | PASS — `config.php` written (gitignored) |
| **Self-locking** | PASS — `install.lock` written; re-run refused with `Already installed` (HTTP 409) |
| Token guard | PASS — install refuses without a matching `INSTALL_TOKEN` |

## Issues discovered & fixed during verification
| # | Issue | Symptom | Fix |
|---|---|---|---|
| 1 | **Monster seeding produced 0 rows** | `monster_templates: 0`, `monster_spawns: 0` → unplayable (no monsters) | `templates/monsters.json` nests monsters as **theme→list** (`{"forest":[...]}`); the seeder assumed a flat list. Added `flattenMonsters()` recursion. Now **50** monsters / **82** spawns. |
| 2 | **Loot drop chances mis-scaled** | Source chances are percentages (0–100); `LootService` expects 0–1, so 15%→100% | Seeder now normalizes `chance/100` when >1. |
| 3 | **`cron/tick.php` parse error** | `*/5` inside the docblock closed the PHP comment | Reworded the comment to avoid `*/`. (`php -l` now clean on all files.) |
| 4 | **Installer SQL splitter** (found in Phase 1 review) | Split-on-`;` dropped comment-preceded `CREATE TABLE` | Strip `--` comments before splitting (verified: 18 statements + migration apply). |

## Security properties verified
- **Token-gated**: requires `INSTALL_TOKEN` (proof of filesystem access) — a random web visitor cannot run it.
- **Self-disabling**: writes `install.lock`; subsequent runs refuse. Consumes the token on success (`@unlink`).
- **No secrets in repo**: `config.php` (with DB creds + JWT secret) is gitignored; only `config.example.php` is committed.

## Reproduce
```
# fresh DB
mysql -u root -e "DROP DATABASE IF EXISTS aethermoor; CREATE DATABASE aethermoor CHARACTER SET utf8mb4;"
rm -f backend_php/config/config.php backend_php/config/install.lock
echo "$(head -c 24 /dev/urandom | base64)" > backend_php/config/INSTALL_TOKEN
php setup/install.php --token="$(cat backend_php/config/INSTALL_TOKEN)" \
  --db-host=127.0.0.1 --db-port=3306 --db-name=aethermoor --db-user=USER --db-pass=PASS \
  --admin-user=admin --admin-email=a@b.c --admin-pass=Secret123
```

## Status
**Installer: VERIFIED.** Clean installs are repeatable and produce a fully seeded, playable database with a superadmin and a generated JWT secret, then lock themselves.
