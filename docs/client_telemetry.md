# Client Telemetry (Phase 5.5)

## Overview

Aethermoor Launcher includes optional, privacy-respecting telemetry to help diagnose
launcher crashes, update failures, and game launch issues. Telemetry is **opt-in** —
disabled by default and can be turned off at any time in Settings.

## Opt-in

Settings → Telemetry → "Send anonymous crash reports (opt-in)"

The choice is stored in `%AppData%\Aethermoor\launcher-settings.json` → `"telemetry"`.

## What is collected

| Field | Example | Purpose |
|---|---|---|
| `event_type` | `login`, `game_launch`, `repair`, `update_install` | Which action was taken |
| `launcher_ver` | `1.0.0` | Which launcher version was in use |
| `os_info` | First 120 chars of `navigator.userAgent` | OS/WebView2 version for compatibility tracking |
| `version` (optional) | `1.2.0` | Which game version was installed during update events |

## What is NOT collected

- Username or account ID
- IP address (logged by the web server, not by telemetry)
- Passwords or JWT tokens
- Character names, inventory, or any game state
- File paths from the user's machine

## Database table: `launcher_telemetry`

```sql
event_type   ENUM('login','game_launch','update_install','repair','crash','asset_sync_error')
launcher_ver VARCHAR(32)
os_info      VARCHAR(200)
extra_data   JSON         -- optional key/value for event-specific context
created_at   DATETIME
```

No `account_id`, no `user_id`, no identifying fields.

## Valid event types

| Event | When sent |
|---|---|
| `login` | After successful authentication |
| `game_launch` | When the Play button is clicked |
| `update_install` | After downloading and launching an installer |
| `repair` | When the Repair button is clicked |

Invalid event types are rejected with HTTP 422.

## API endpoint

```http
POST /api/launcher/telemetry
Content-Type: application/json

{
  "event_type": "game_launch",
  "launcher_ver": "1.0.0",
  "os_info": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)..."
}
```

No authentication required — the endpoint is public and the data is intentionally
non-identifying. Rate limiting applies (20 requests / 60 seconds per IP).

## GDPR notes

- No personal data is collected — telemetry does not fall under GDPR Article 4(1)
- No cookies or persistent identifiers are set
- Data is stored on the Afrihost server in the `launcher_telemetry` table
- Admin can purge old telemetry rows directly via SQL: `DELETE FROM launcher_telemetry WHERE created_at < DATE_SUB(NOW(), INTERVAL 90 DAY)`

## Admin access

Telemetry data is visible to `admin_level >= 2` via direct database access. No dedicated
admin UI for telemetry is provided in Phase 5.5 — it is intended for developer diagnostics
only, not operational dashboards.
