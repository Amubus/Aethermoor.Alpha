# Aethermoor — Developer Guide (Phase 1)

How to set up, run, and extend the new PHP backend. Aimed at a developer with no
prior context (a project completion goal).

## Stack
- **PHP 8.1+** (PDO_MySQL, json, mbstring, openssl), **MySQL/MariaDB**, **Apache/LiteSpeed** with `.htaccess`.
- No Composer required (custom PSR-4 autoloader). No long-running processes; a cron job drives world ticks.

## Layout
```
backend_php/
  config/   config.example.php        # template; installer writes config.php (gitignored)
  public/   index.php, .htaccess       # web entry — DOCUMENT ROOT points here
  src/
    Core/         Bootstrap, Database, Router, Request, Response, Auth, Validator, RateLimiter, Logger
    Middleware/   AuthMiddleware, AdminMiddleware
    Controllers/  Health, Auth, Character, World, Combat, Inventory, Admin
    Services/     ContentService, CharacterService, CombatService, LootService, Seeder
    Repositories/ Account, Character, Item, World, Audit
  routes.php                          # the API route table
  storage/  logs/ cache/              # runtime (gitignored)
database/   schema_v1.sql
setup/      install.php               # secure installer (delete after install)
cron/       tick.php                  # world tick (cron)
world_data/                           # JSON content (source of truth)
tests/      run.php, unit/, validation/, integration/
```

## Local / host setup
1. Create a MySQL database + user.
2. Create the install token: put a random string in `backend_php/config/INSTALL_TOKEN`.
3. Run the installer (CLI):
   ```
   php setup/install.php --token=THE_TOKEN \
     --db-host=localhost --db-name=DB --db-user=USER --db-pass=PASS \
     --admin-user=admin --admin-email=a@b.c --admin-pass=Secret123
   ```
   It applies the schema, seeds content from `world_data/`, creates the admin,
   writes `config.php` (with a generated JWT secret), and locks itself.
4. **Delete `setup/`** after install.
5. Point the web server document root (or an `.htaccess` alias) so `/api/*` serves
   `backend_php/public/index.php`.
6. Add cron: `*/5 * * * * php /path/to/cron/tick.php`.
7. Verify: `GET /api/health` → `{ok:true, data:{db:"ok", schema_version:1}}`.

## Running tests
```
php tests/run.php          # unit + validation (no DB)
```
Integration (DB) loop: see `tests/integration/README.md`.

## Conventions
- **Controllers** are thin: validate → call services/repositories → `Response::ok/error`.
- **Services** hold game logic (pure where possible; combat/loot are seedable for tests).
- **Repositories** are the only place that touches SQL.
- **Money/item mutations** go through `Database::transaction()` (reentrant).
- **Content** lives in `world_data/` JSON; never hardcode content in code.
- **Secrets** only in `config.php`/env (gitignored). Templates end in `.example.php`.

## Adding an endpoint
1. Add a method to the relevant controller (validate input, authorize ownership).
2. Register it in `routes.php` with `['auth'=>true]` / `['admin'=>N]` as needed.
3. Add/extend a repository method if DB access is required.
4. Add a unit test for any new pure logic; document the endpoint in `docs/api_v1.md`.

## Security checklist (when extending)
- Owner-check every character-scoped action (`findOwned`).
- Gate admin actions by `admin_level`; audit mutations (`AuditRepository::log`).
- Validate + clamp all client input server-side (never trust hp/positions/amounts).
- Wrap multi-write economy actions in a transaction.

## Known follow-ups (see phase1_completion_report.md)
Execute the suite on a PHP host, automate the DB integration loop, implement auth
email (password reset), and port the deep item/skill systems.
