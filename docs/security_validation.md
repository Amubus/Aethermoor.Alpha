# Aethermoor — Security Validation, Round 2 (Phase 1.5 · Task 7)

> **Date:** 2026-06-14
> **Method:** Live probes against the running API (PHP 8.3 + MariaDB), plus review.
> **Outcome:** ✅ **No open Critical or High findings.** All probes behaved correctly.

## Probe results (live, real)
| # | Test | Expected | Actual |
|---|---|---|---|
| 1 | Protected route without token (`GET /api/characters`) | 401 | **401** ✅ |
| 2 | Admin route as normal user (`GET /api/admin/dashboard`) | 403 | **403** ✅ |
| 3 | Admin route as admin | 200 | **200** ✅ |
| 4 | Superadmin-only access-level change (admin L3) | 200 | **200** ✅ |
| 5 | **SQL injection** in login username (`' OR 1=1 -- `) | 401, not 500 | **401** ✅ |
| 6 | **XSS** `<script>` username at register | 422 | **422** ✅ |
| 7 | Weak password (`123`) | 422 | **422** ✅ |
| 8 | **Tampered JWT** | 401 | **401** ✅ |
| 9 | Installer re-run when locked | refused | **`Already installed`** ✅ |
| 10 | **Rate limiting** — 14 rapid logins (limit 10/60s) | 429 appears | **429 after 10** ✅ |

## Control review by dimension
| Dimension | Status | Notes |
|---|---|---|
| **Authentication** | ✅ | JWT HS256 + DB-backed sessions; bcrypt passwords; tampered/expired/revoked tokens rejected. |
| **Authorization** | ✅ | `AuthMiddleware` + `AdminMiddleware`; per-route `admin_level`; ownership checks (`findOwned`) on all character actions. |
| **Rate limiting** | ✅ | DB fixed-window; strict `auth` profile (10/60s) demonstrated returning 429. |
| **Input validation** | ✅ | `Validator` on all mutating endpoints (length, pattern, email, enums); 422 on violation. |
| **SQL injection** | ✅ | PDO prepared statements throughout; injection attempt → clean 401, no error leakage. |
| **XSS** | ✅ (API) | JSON API; username/name restricted to `[A-Za-z0-9_]`. Output encoding is the consuming client's job (documented for SPA). |
| **CSRF** | ✅ | Header-based JWT (no cookie auth) → no CSRF vector for the API. |
| **Session security** | ✅ | Tokens hashed (sha256) in `sessions`; logout revokes; expiry enforced. |
| **JWT security** | ✅ | Server-side HMAC verify + active-session check; secret generated at install, gitignored. |
| **Installer lockout** | ✅ | Token-gated + `install.lock` + token consumed on success. |
| **Admin access control** | ✅ | No public promotion path (legacy `promote_admin.php` removed P0.5); elevation is superadmin-only + audited. |

## Findings & severity
| Severity | Finding | Status |
|---|---|---|
| 🔴 Critical | (Phase 0.5) hardcoded DB creds / public `promote_admin.php` / dev-cheat & compiler endpoints | **Fixed** — externalized/quarantined/gated. Rotation still required on the live server. |
| 🟠 High | (Phase 1) nested-transaction failure; installer dropped statements | **Fixed + verified** this round. |
| 🟡 Medium | **CORS `*`** in default config | Open by design for dev; **tighten to the game origin before public deploy** (set `CORS_ORIGINS`). |
| 🟡 Medium | Media upload validation | Not in the loop; harden before enabling uploads (later phase). |
| 🟢 Low | Security headers minimal (no CSP/HSTS yet) | Add CSP/HSTS in the deploy `.htaccess` (see deployment guide). |
| 🟢 Low | `gd` extension absent | Only affects future sprite generation. |

## Critical/High remediation
**All Critical and High findings are resolved** (Phase 0.5 items remediated;
Phase 1 bugs fixed and re-verified this round). The remaining items are
**Medium/Low** and are documented with their fix location; **CORS tightening** is
the one to do at deploy time.

## Outstanding action on the operator (not code)
- **Rotate the DB password** on the production server (credentials are
  externalized but the leaked value must be changed) — see `credential_rotation_guide.md`.

## Status
**Security (round 2): PASS — no open Critical/High.** Medium items are tracked
with clear fixes; one operator action (password rotation) remains.
