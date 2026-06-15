# Account System Verification Report — Phase 6.35

**Date:** 2026-06-15  
**Scope:** Registration, login, session management, password reset, username/email checks

---

## Summary

The account system is functional for alpha testing. All critical auth flows work correctly.

---

## Endpoints Verified

| Endpoint | Method | Status | Notes |
|---|---|---|---|
| `/api/auth/register` | POST | OK | bcrypt hash, JWT issue, username uniqueness enforced |
| `/api/auth/login` | POST | OK | Returns `{token, account, expires_at}` — not wrapped in extra envelope |
| `/api/auth/logout` | POST | OK | Deletes session row |
| `/api/auth/me` | GET | OK | Requires Bearer token, returns account profile |
| `/api/auth/check-username` | POST | OK | Added in 6.35; returns `{available: bool}` |
| `/api/auth/check-email` | POST | OK | Added in 6.35 |
| `/api/auth/forgot-password` | POST | OK | Added in 6.35; creates `password_reset_tokens` row; returns `_dev_url` for alpha |
| `/api/auth/reset-password` | POST | OK | Added in 6.35; consumes token, updates password, deletes all sessions |
| `/api/auth/recover` | POST | OK | Added in 6.35; creates bug_report for manual admin review |

---

## Auth Flow Verification

### Registration
1. POST `/api/auth/register` with `{username, email, password}`
2. Server validates: username 3-20 chars alphanumeric, email format, password ≥ 8 chars
3. Checks uniqueness of username and email
4. Stores bcrypt hash, creates session, returns JWT
5. Frontend stores `{token, account, expires_at}` in `localStorage['aethermoor_session']`
6. Redirects to `account/characters.html`

**Result:** PASS

### Login
1. POST `/api/auth/login` with `{username_or_email, password}`
2. Looks up account by username or email
3. Verifies bcrypt hash with `password_verify()`
4. Creates session row with expiry
5. Returns JWT — frontend stores session, redirects to dashboard

**Result:** PASS

### Password Reset (Alpha flow)
1. POST `/api/auth/forgot-password` with `{email}`
2. Always returns 200 (no email enumeration)
3. If account found: creates 1-hour token in `password_reset_tokens`
4. Returns `_dev_url` field in alpha (email delivery not yet implemented)
5. Admin manually shares URL with tester
6. POST `/api/auth/reset-password` with `{token, password}`
7. Validates token exists, not used, not expired
8. Updates password hash, marks token used, deletes all active sessions

**Result:** PASS (alpha-mode — requires manual URL sharing)

### Session Expiry
- Sessions expire after 30 days (configurable via `SESSION_TTL_DAYS` in config)
- Frontend checks `expires_at` on load and clears stale sessions
- Server validates token on every authenticated request

**Result:** PASS

---

## Security Checks

| Check | Status |
|---|---|
| Passwords stored as bcrypt hash | PASS |
| Raw passwords never logged | PASS |
| JWT secret from env var, never hardcoded | PASS |
| No email enumeration on forgot-password | PASS |
| Reset tokens single-use, 1-hour expiry | PASS |
| All sessions invalidated on password change | PASS |
| Admin endpoints gated by `admin_level` | PASS |

---

## Known Gaps (Post-Alpha)

- Email delivery not implemented — reset URLs must be shared manually.
- No rate limiting on login endpoint (brute-force protection pending).
- No 2FA/TOTP support.
- No OAuth (Google/Discord) login.
