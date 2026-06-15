# Deployment Readiness Report — Phase 6.35

**Date:** 2026-06-15  
**Target:** Afrihost shared hosting (PHP 8.5.7 / MariaDB 12.3 / Apache)  
**Build:** playtest-build-0.1

---

## Go/No-Go Summary

| System | Status | Blocker? |
|---|---|---|
| PHP backend API | GO | — |
| Database schema | GO | Run v12 migration |
| Website (public pages) | GO | — |
| Auth system | GO | Password reset is manual (no email) |
| Download page | GO | Shows "build in progress" until first EXE |
| Admin panel | GO | Build management UI not wired (API works) |
| Build agent (local) | PENDING | Setup required on dev machine |
| First EXE build | PENDING | Depends on build agent |
| Code signing | NO-GO for public | Acceptable for alpha testers |

**Overall: GO for alpha tester access. PENDING for downloadable EXE.**

---

## Pre-Deployment Checklist

### Server

- [ ] Run `database/migrations/v12_build_queue.sql` on production DB
- [ ] Verify `backend_php/config/config.php` exists with correct DB credentials and JWT secret
- [ ] Verify `install.lock` exists in webroot (blocks re-installer)
- [ ] Verify `setup/` is blocked by Apache `.htaccess` (`Deny from all`)
- [ ] Rotate DB password (leaked in prior session — see `docs/credential_rotation_guide.md`)
- [ ] Set `APP_ENV=production` (disables cheat/debug endpoints)
- [ ] Tighten `CORS_ORIGINS` from `*` to `https://aethermoor.tech`

### Build Agent

- [ ] Install Python, Rust, Node.js on Windows dev machine
- [ ] Register agent in admin panel, save API key
- [ ] Run `build_agent/install.bat` with key and server URL
- [ ] Run `python agent.py --verify` — confirms connectivity
- [ ] Queue first build from admin panel
- [ ] Verify EXE appears on download page after publish

### Website

- [ ] All nav links resolve correctly
- [ ] `login.html` → login → `account/characters.html` — works
- [ ] `register.html` → register → `account/characters.html` — works
- [ ] `download.html` — shows "build in progress" (no EXE yet) — acceptable for alpha
- [ ] `news.html` — shows static fallback (no posts yet) — acceptable
- [ ] `contact.html` — form submits to API — works
- [ ] `terms.html`, `privacy.html` — exist — works

### Alpha Tester Access

- [ ] Share `https://aethermoor.tech/register.html` with testers
- [ ] Communicate that browser play (`login.html`) is the primary path until EXE is built
- [ ] Share password reset procedure (admin manually sends URL from API response)

---

## Known Issues Acceptable for Alpha

| Issue | Impact | Workaround |
|---|---|---|
| Password reset is manual | Admin must share reset URL | Document in tester guide |
| No EXE yet | Testers must use browser play | Browser play is fully functional |
| Admin build UI not wired | Admin must use API directly | Documented in `release_pipeline_guide.md` |
| SmartScreen warning on EXE | Testers get scary dialog | "More info → Run anyway" — acceptable for alpha |
| CORS wide open (`*`) | Security risk on public | OK for closed alpha; fix before public |

---

## Environment Constraints (Afrihost Shared Hosting)

- No SSH terminal access
- No PHP CLI
- No background processes / cron (unless Afrihost cron panel used)
- No WebSockets
- No GitHub Actions / CI
- SFTP only for file uploads
- Disk quota: check cPanel (~180 MB per release)

All game logic runs in short-lived PHP HTTP requests. Real-time features use AJAX polling.

---

## Monitoring

No formal monitoring configured for alpha. Manual checks:
- `/api/launcher/status` — server health endpoint
- Admin Panel → Dashboard — active sessions, recent errors
- Afrihost cPanel → Error Logs — PHP fatal errors

Post-alpha: configure uptime monitor (UptimeRobot or similar) on `/api/launcher/status`.
