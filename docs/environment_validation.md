# Aethermoor — Environment Validation (Phase 1.5 · Task 1)

> **Date:** 2026-06-14
> **Tool:** [`tools/environment_check.php`](../tools/environment_check.php) — run `php tools/environment_check.php` (CLI or web). Exit 0 = ready.
> **Verified on:** PHP **8.3.31** + **MariaDB 12.3.2** (MySQL-compatible), local. Result: **19 passed, 0 failed**.

## Requirements

| Requirement | Minimum | Notes |
|---|---|---|
| **PHP** | 8.1+ | Uses `never` type, `str_starts_with`, enums-free OOP. Verified on 8.3. |
| **PHP ext: pdo, pdo_mysql** | required | Database layer (PDO). |
| **PHP ext: json** | required | Content + API payloads. |
| **PHP ext: mbstring** | required | Validator length checks. |
| **PHP ext: openssl** | required | TLS / crypto availability. |
| **PHP ext: fileinfo** | recommended | Upload validation (later phases). |
| **PHP ext: gd** | recommended | Sprite generation (later phases). **Not required for the loop.** |
| **MySQL / MariaDB** | MySQL 8+ / MariaDB 10.4+ | InnoDB, utf8mb4, JSON columns. Verified on MariaDB 12.3. |
| **Apache / LiteSpeed** | `mod_rewrite` (`.htaccess`) | Routes `/api/*` to the front controller. |
| **Cron** | ≤5 min interval | Runs `cron/tick.php` (world respawn). |

## Required Apache modules
- `mod_rewrite` (URL routing via `backend_php/public/.htaccess`).
- `mod_headers` (optional; security headers are also set in PHP).

## Required file permissions
| Path | Permission | Why |
|---|---|---|
| `backend_php/config/` | writable during install | Installer writes `config.php` + `install.lock`. |
| `backend_php/storage/logs/` | writable | App logs. |
| `backend_php/storage/cache/` | writable | Content cache. |
| `world_data/` | readable | Content (source of truth). |
| `backend_php/config/config.php` | **non-writable after install**, non-served | Holds secrets. |

## Required cron configuration
```
# every 5 minutes — world tick (respawn etc.)
*/5 * * * * /usr/bin/php /home/USER/aethermoor/cron/tick.php >/dev/null 2>&1
```

## Hosting configuration
- **Document root** for the API → `backend_php/public/` (or alias `/api` to it).
- `config/`, `app`-equivalent (`backend_php/src`), `storage/`, `world_data/` should not be directly web-served (the `.htaccess` denies sensitive types as defense-in-depth).
- HTTPS enforced; PHP `display_errors` Off in production.

## Actual check output (this environment)
```
PHP            [PASS] PHP >= 8.1            found 8.3.31
Required ext   [PASS] pdo, pdo_mysql, json, mbstring, openssl
Recommended    [PASS] fileinfo  [WARN] gd, curl (optional)
JWT/crypto     [PASS] hash_hmac, random_bytes, password_hash
Filesystem     [PASS] config, storage/logs, storage/cache writable
Content        [PASS] world_data + templates present
Database       [PASS] connect 12.3.2-MariaDB; [PASS] schema v1
Limits (info)  memory_limit 128M; max_execution_time 0; upload_max_filesize 2M
RESULT: 19 passed, 5 warnings, 0 failed -> ENVIRONMENT OK
```
> The 5 "warnings" are the 2 optional extensions (gd, curl) + 3 informational limit rows (the checker tallies INFO rows under warnings — cosmetic only). **Zero failures.**

## Afrihost pre-flight checklist
1. Confirm PHP 8.1+ selectable and `pdo_mysql, mbstring, openssl, json, fileinfo` enabled.
2. Confirm `gd` available if you intend server-side sprite generation later.
3. Confirm cron available at ≤5-min interval.
4. Confirm `.htaccess` / `mod_rewrite` honored (LiteSpeed does).
5. Note `upload_max_filesize`/`post_max_size` for media (later phases).
6. Create the MySQL DB + user; have credentials ready for the installer.
