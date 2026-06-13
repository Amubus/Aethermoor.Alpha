# Aethermoor — Credential Rotation Guide (Phase 0.5 · Task 2)

> **Date:** 2026-06-13
> **Purpose:** Identify every credential the system uses, mark which are
> known-compromised, and give exact rotation steps. **No secret values appear in
> this document or anywhere in the repository.** Real values live only in
> gitignored files (`backend/.env`, future `config/config.php`) and the hosting
> control panel.

## ⚠️ Priority: the database password is COMPROMISED

The production MySQL password was committed to source in 14 files and existed in a
local git commit before it was purged. **Treat it as leaked and rotate it now**,
even though it has been removed from the repo. Externalizing a secret is not the
same as rotating it.

---

## Credential register

| # | Credential | Used by | Stored where (target) | Status | Action |
|---|---|---|---|---|---|
| C1 | **MySQL DB password** (user `aetherz1l2j4_admin`, db `aetherz1l2j4_aethermoor`) | `backend/.env` → `config.py`; future PHP `config/config.php` | env file outside webroot / host panel | 🔴 **Compromised** | Rotate immediately (C1 steps) |
| C2 | **Flask `SECRET_KEY`** | session signing, JWT (legacy) | `backend/.env` | 🟠 Default was `change-me-in-production` | Generate strong random; set in env |
| C3 | **JWT signing key** (new PHP API) | `/api/*` auth tokens | `config/config.php` (env) | 🆕 Not yet created | Generate at install (C3 steps) |
| C4 | **Admin account password** | admin panel login | `users` table (bcrypt hash) | 🟠 Created via insecure legacy flow | Reset via new installer / admin tool |
| C5 | **SMTP credentials** (email: verify, password-reset, tickets) | email transport (to be implemented) | env / host panel | 🆕 Not yet configured | Create mailbox; store in env (C5 steps) |
| C6 | **AI provider API keys** (OpenAI / Anthropic / Google) | future AI content/asset pipeline | env / host panel | 🆕 Not yet used | Add only when pipeline is built; env-only (C6 steps) |
| C7 | **RSA keypair** (`keys/server_*.pem`) | `cryptography` encryption module | `keys/` (gitignored) | 🟡 Auto-generated on first run | Regenerate if `keys/` ever exposed |

---

## C1 — Rotate the MySQL password (do first)

1. **Control panel:** Afrihost cPanel → *MySQL Databases* → under *Current Users*,
   set a new strong password for `aetherz1l2j4_admin` (use a 24+ char random
   password; a password manager generator is ideal). Apply.
2. **Update the app secret store (never the repo):**
   - Python (now): edit `backend/.env` → set the new `DATABASE_URL` (single-quoted
     so `#`/`"` are literal). Example *shape only*:
     `DATABASE_URL='mysql+pymysql://aetherz1l2j4_admin:NEW_PASSWORD@localhost:3306/aetherz1l2j4_aethermoor?charset=utf8mb4'`
   - PHP (after Phase 1): set the new value in `config/config.php` (gitignored) or
     a host environment variable `DB_PASSWORD`.
3. **Restart** the app / clear opcache so the new credential is picked up.
4. **Verify** a normal login works; check logs for auth failures.
5. **Confirm no leftover copies:** `git grep -i 'NEW_PASSWORD'` and a repo-wide
   search must return nothing. The old password must not be reused anywhere.

## C2 — Flask SECRET_KEY

1. Generate: `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
2. Put it in `backend/.env` as `SECRET_KEY=<value>` (gitignored).
3. Never commit it. Rotating it invalidates existing signed sessions (users re-login).

## C3 — JWT signing key (new PHP API)

1. Generate a 256-bit secret: `php -r "echo bin2hex(random_bytes(32)).PHP_EOL;"`.
2. Store as `JWT_SECRET` in `config/config.php` (gitignored) or host env.
3. The new installer (Phase 1 Task 3) generates this automatically and writes it
   to the gitignored config; document the value's location, never the value.

## C4 — Admin account password

- The old admin was created/promoted via the now-removed insecure flow.
- Reset it through the **new secure installer's admin-creation step** (bcrypt via
  PHP `password_hash`), or, after launch, via the gated admin User Manager.
- Enforce a strong password and (optionally) 2FA.

## C5 — SMTP credentials (email)

1. Create a dedicated mailbox in cPanel (e.g. `no-reply@aethermoor.tech`).
2. Note host/port/user; store in env: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
   `SMTP_PASS` (gitignored config / host env).
3. Wire the auth email flow (password reset, verification) to read from env.
4. Test with a real send before relying on it.

## C6 — AI provider API keys (future)

- Add **only** when the AI content/asset pipeline is implemented.
- Store each as an env var (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
  `GOOGLE_API_KEY`), never in code or committed config.
- The pipeline's abstraction layer (see `ai_content_pipeline.md`) reads keys from
  env so providers can be swapped without code change.

## C7 — RSA server keypair

- Generated on first run into `keys/` (now gitignored).
- If the directory is ever exposed, regenerate the pair and re-issue any tokens
  that depended on it.

---

## Standing rules

1. **No secret values in the repository, ever** — not in code, not in committed config, not in docs (this file included).
2. Real values live only in gitignored env files (`backend/.env`, `config/config.php`) and the hosting control panel.
3. Every committed config has a **`*.example`** template with placeholders.
4. On suspected exposure: rotate first, investigate second.
5. Keep this register updated as new credentials (SMTP, AI keys) are introduced.

## Rotation checklist (copy per incident)

- [ ] New value generated (strong, unique)
- [ ] Updated in gitignored env / host panel
- [ ] App restarted / opcache cleared
- [ ] Functionality verified
- [ ] Old value invalidated and not reused
- [ ] `git grep` confirms no value committed
