# Shared Hosting Distribution (Phase 5.5)

## Overview

All Phase 5.5 server-side components are designed to run on Afrihost shared hosting
(PHP 8.x, MySQL/MariaDB, Apache 2.4) with no VPS, Docker, Redis, or background workers.

## Afrihost compatibility checklist

| Requirement | Phase 5.5 implementation | Shared-host compatible? |
|---|---|---|
| PHP runtime | PHP 8.x (Apache mod_php) | ✓ Yes |
| Database | MariaDB / MySQL — 4 new tables | ✓ Yes |
| Static file hosting | NSIS installer + asset PNGs served by Apache | ✓ Yes |
| Background processes | None — all triggered by player HTTP request | ✓ Yes |
| WebSockets | None (launcher uses REST polling) | ✓ Yes |
| CLI / cron | None required for Phase 5.5 | ✓ Yes |
| Write access | `world_data/assets/` for asset publish | ✓ Yes (chmod 755) |
| HTTPS | Let's Encrypt (free, Afrihost control panel) | ✓ Yes |

## Deployment procedure

### 1. Apply Phase 5.5 migration

```sql
-- via phpMyAdmin or Afrihost MySQL panel
SOURCE database/migrations/v7_phase55_launcher.sql;
```

### 2. Upload launcher download files

Via Afrihost FTP or File Manager:

```
public_html/downloads/
├── AethermoorSetup_1.0.0_x64-setup.exe    (NSIS installer)
└── (patch ZIPs as they are created)
```

### 3. Verify world_data permissions

```bash
chmod 755 world_data/assets/
chmod 644 world_data/assets/**/*.png
chmod 644 world_data/manifest.json
```

### 4. Create launcher release record

Via admin API or phpMyAdmin:

```sql
INSERT INTO launcher_releases
  (version_string, is_published, download_url, installer_checksum, installer_size, release_notes)
VALUES
  ('1.0.0', 1, 'https://aethermoor.tech/downloads/AethermoorSetup_1.0.0_x64-setup.exe',
   'sha256hexhere', 5242880, 'Initial release.');
```

Or via admin API: `POST /api/admin/releases` then `POST /api/admin/releases/{id}/publish`.

### 5. Tighten CORS

In `backend_php/config/config.php` (gitignored):

```php
'cors_origins' => 'https://aethermoor.tech',
```

### 6. Test the public endpoints

```bash
curl https://aethermoor.tech/api/launcher/status
curl https://aethermoor.tech/api/launcher/version-check?current=0.0.0
curl https://aethermoor.tech/api/launcher/news
curl https://aethermoor.tech/api/launcher/manifest
```

All should return `{"ok":true,...}`.

## .htaccess rules

Add to `public_html/.htaccess` (or `world_data/.htaccess`):

```apache
# Prevent directory listing of downloads and assets
Options -Indexes

# Allow CORS preflight from the launcher
Header always set Access-Control-Allow-Origin "https://aethermoor.tech"
Header always set Access-Control-Allow-Methods "GET, POST, OPTIONS"
Header always set Access-Control-Allow-Headers "Authorization, Content-Type"
```

## Bandwidth estimation

| Scenario | Monthly bandwidth |
|---|---|
| 100 players, each installs launcher once | 100 × 7 MB = 700 MB |
| 100 players, daily asset sync (5 MB first run) | 100 × 5 MB + daily deltas ≈ 600 MB |
| 100 players, 2 major updates/month | 200 × 5 MB = 1 GB |
| **Total estimated (100 players)** | **~2.3 GB/month** |

Afrihost's entry plans include 100+ GB/month — well within budget for launch scale.

## Blockers assessment

No Phase 5.5 blockers found for shared hosting. The `docs/phase55_blockers.md` file
was not required — all 14 systems are compatible with the Afrihost environment.
