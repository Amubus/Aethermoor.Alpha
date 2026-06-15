# Website QA Report — Phase 6.35

**Date:** 2026-06-15  
**Phase:** 6.35 — Launcher Recovery, Build Automation, Distribution & Alpha Deployment  
**Scope:** `website/` public-facing pages

---

## Summary

| Category | Issues Found | Fixed in 6.35 |
|---|---|---|
| Navigation | 3 | 3 |
| Auth / session handling | 5 | 5 |
| Missing pages | 3 | 3 |
| CSS gaps | 1 | 1 |
| Download page | 2 | 2 |
| API compatibility | 1 | 1 |

All issues resolved. Website is QA-green for alpha tester access.

---

## Issues Found and Fixed

### NAV-1 — Missing News link in `index.html`
- **Before:** Nav had Features, Screenshots, Download, Shop, Forum, Support, Play Now.
- **Fix:** Added `news.html` link; removed Shop (not live) and inline anchor links.
- **File:** `website/index.html`

### NAV-2 — `download.html` nav missing News
- **Before:** No News link in download page nav.
- **Fix:** Added News link to all nav bars consistently.

### NAV-3 — `news.html` not created
- **Fix:** Created `website/news.html` with dynamic `/api/launcher/news` fetch and static fallback.

### AUTH-1 — `auth.js` stored full API envelope in localStorage
- **Before:** `localStorage.setItem('aethermoor_session', JSON.stringify(data))` stored `{ok,data:{token,account,expires_at}}`. Token was at `session.data.token`.
- **Fix:** Extract and store `{token, account, expires_at}` directly.
- **File:** `website/js/auth.js`

### AUTH-2 — `auth.js` error messages were `[object Object]`
- **Before:** `throw new Error(data.error)` — API returns `{code, message}` object, not string.
- **Fix:** Added `apiError()` helper that reads `data.error.message`.

### AUTH-3 — Login redirected to `index.html`
- **Before:** After login, redirected to homepage.
- **Fix:** Redirect to `account/characters.html` (the post-login destination).

### AUTH-4 — No real-time username/email availability check
- **Fix:** Added debounced fetch calls to `/api/auth/check-username` and `/api/auth/check-email` on register page.

### AUTH-5 — No `window.AmAuth` global
- **Fix:** Exposed `window.AmAuth = {getSession, clearSession, isLoggedIn, API_BASE}` for use by account pages.

### CSS-1 — Missing `.input-status` classes
- **Before:** `auth.js` used `.input-status`, `.input-status.available`, `.input-status.taken`, `.input-status.checking` but none existed in the stylesheet.
- **Fix:** Added all four classes to `website/css/website.css`.

### PAGE-1 — `terms.html` missing
- **Fix:** Created `website/terms.html` with alpha TOS.

### PAGE-2 — `privacy.html` missing
- **Fix:** Created `website/privacy.html` with data handling policy.

### PAGE-3 — `contact.html` missing
- **Fix:** Created `website/contact.html` with contact form wired to `/api/auth/recover`.

### DL-1 — `download.html` linked to `.bat` launcher
- **Before:** Download button pointed to `Play-Aethermoor.bat`.
- **Fix:** Page dynamically fetches `/api/launcher/version` and populates real installer/portable URLs; shows "build in progress" when no release exists.

### DL-2 — `news.html` not linked from download page
- **Fix:** Added News link to download page nav.

### API-1 — `GET /api/launcher/version` required `?current=` param
- **Before:** Without `?current=`, `$current` defaulted to `'0.0.0'` and always returned `update_available: true`; response was missing `portable_url`, `portable_checksum`, `portable_size`, `version_string`.
- **Fix:** Made `current` optional; when absent, `update_available` returns `null`; added all portable fields and `version_string` alias.
- **File:** `backend_php/src/Controllers/LauncherApiController.php`

---

## Pages Verified Working

| Page | Auth Required | Status |
|---|---|---|
| `index.html` | No | OK — news + download CTAs, News in nav |
| `login.html` | No | OK — redirects to characters if already logged in |
| `register.html` | No | OK — real-time username/email check |
| `reset-password.html` | No | OK — has all required element IDs |
| `download.html` | No | OK — dynamic version fetch with graceful fallback |
| `news.html` | No | OK — dynamic news fetch with static fallback |
| `terms.html` | No | OK — created |
| `privacy.html` | No | OK — created |
| `contact.html` | No | OK — created, form wired to API |
| `account/characters.html` | Yes | OK — auth guard added, redirects to login |

---

## Outstanding (Post-Alpha)

- `forum/`, `support/` subdirectories are static stubs — no dynamic content yet.
- `shop.html` link removed from main nav (not implemented).
- Email infrastructure needed for password reset (currently returns `_dev_url` in response body).
- CORS_ORIGINS should be tightened from `*` to production domain before public launch.
