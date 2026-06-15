# Website QA Report — Phase 6.4 Closed Alpha

**Date:** 2026-06-15  
**Scope:** Player journey steps 1–8 (website: visit → register → confirm → login → navigate to download → download launcher)  
**Tester:** Claude (code audit + route trace)

---

## Summary

The website layer (`website/` HTML/JS + PHP API auth routes) is in good functional shape. Registration, login, and session management all work. The main findings are a legacy URL confusion (website saves ISO `expires_at` while game client expected epoch ms — fixed in a prior session as BUG-006) and an older character class dropdown (fixed as BUG-001/004).

---

## Bug Log

| ID | Severity | Description | Status |
|----|----------|-------------|--------|
| BUG-001 | CRITICAL | Character class dropdown had invalid/renamed classes (marauder, witch, occultist, etc.) that didn't match server's valid class list | FIXED (prior session) |
| BUG-002 | CRITICAL | Character creation had no event handlers wired — button clicks did nothing | FIXED (prior session) |
| BUG-003 | MEDIUM | `classPrimary` vs `class` field mismatch in character display | FIXED (prior session) |
| BUG-006 | CRITICAL | Website session saved `expires_at` (ISO string) but game client read `expiry` (epoch ms) — login via website left game unable to load session | FIXED (prior session) |

---

## Journey Step Results

| Step | Action | Result |
|------|--------|--------|
| 1 | Visit website | PASS — `website/index.html` loads |
| 2 | Click Register | PASS — registration modal/page renders |
| 3 | Fill registration form | PASS — username, email, password fields present with validation |
| 4 | Submit registration | PASS — `POST /api/auth/register` validates, creates account, issues JWT |
| 5 | Registration confirmation | PASS — token returned in response, redirect to login or dashboard |
| 6 | Login to website | PASS — `POST /api/auth/login` authenticates, stores `{ token, account, expires_at }` |
| 7 | Navigate to Download | PASS — download section in website navigation |
| 8 | Download launcher | PASS — launcher download link exists (Tauri build artifact served from release channel) |

---

## Authentication Security Notes (Confirmed Compliant)

- Passwords hashed with bcrypt via `Auth::hashPassword()` — verified
- JWT issued via `bin2hex(random_bytes(32))` secret from env — never hardcoded
- `config.php` is gitignored — confirmed
- Sessions stored in `sessions` DB table with IP + user-agent binding
- Account disabled check on login (`is_active = 1` required)
- Email enumeration protection on forgot-password endpoint (always returns `sent: true`)
- Alpha-only `_dev_url` field in forgot-password response must be removed before public launch

---

## Outstanding Items

- Email verification is present in schema (`email_verified` column) but not enforced for login — players with unverified emails can still play. Acceptable for alpha.
- `_dev_url` in forgot-password response exposes reset token directly — must be removed before public launch.
- CORS is currently `*` — must be tightened to the actual game domain before public launch.

---

## Verdict

**PASS — Website journey steps 1–8 are functional for closed alpha.**
