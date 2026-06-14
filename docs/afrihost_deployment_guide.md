# Aethermoor — Afrihost Shared Hosting Deployment Guide
**Phase 6.35 — No SSH required**

> Written for a non-technical owner. Follow in order. No terminal, no SSH, no command line.

---

## What you need

- An Afrihost shared-hosting account with **cPanel**
- PHP 8.1 or 8.2 selectable in cPanel (MultiPHP Manager)
- A MySQL database created in cPanel
- The Aethermoor files (this project folder)

---

## Step 1 — Upload files via File Manager

Choose **Option A** (simplest — no cPanel domain changes) or **Option B** (cleanest separation).

---

### Option A — Upload directly into public_html/ (recommended for most users)

1. In cPanel, open **File Manager**.
2. Navigate to `public_html/`.
3. Upload **all project files** into `public_html/`. The folder structure must look like:
   ```
   public_html/
     .htaccess          ← the root routing file (already included in the project)
     index.php          ← root PHP router
     backend_php/
     frontend/
     world_data/
     database/
     ...
   ```
4. That's it — no document-root change needed. The root `.htaccess` routes `/api/` and
   `/setup/` to the correct PHP entry points, and blocks all sensitive server-side directories.

> `world_data/`, `backend_php/config/`, `backend_php/src/`, and `database/` are blocked by
> the root `.htaccess` with a 403 even though they sit inside public_html. No one can access
> them via a browser.

---

### Option B — Upload outside public_html/ and set a custom document root

1. In cPanel, open **File Manager**.
2. Navigate to your home directory (e.g. `/home/USERNAME/`).
3. Create a folder called `aethermoor/`.
4. Upload **all project files** into `aethermoor/`.
5. In cPanel → **Domains**, find your domain and change its **Document Root** to:
   ```
   /home/USERNAME/aethermoor/backend_php/public
   ```
   Files outside `backend_php/public/` are completely outside the web root and cannot be
   accessed at all — no `.htaccess` block needed.

---

---

## Step 2 — Set PHP version

1. In cPanel → **MultiPHP Manager**.
2. Find your domain in the list.
3. Select **PHP 8.1** or **PHP 8.2**.
4. Click **Apply**.

---

## Step 3 — Create the database

1. cPanel → **MySQL Databases**.
2. Under "Create New Database", enter a name (e.g. `aethermoor`) → **Create Database**.
3. Under "MySQL Users", create a user with a strong password.
4. Under "Add User To Database", add your new user to the database with **All Privileges**.
5. Write down: **database name**, **username**, **password**. Host is always `localhost`, port `3306`.

---

## Step 4 — Run the web installer

1. Open your browser and visit:
   ```
   https://yourdomain.com/setup/
   ```

2. **Step 1 — Environment Check**
   - The installer shows PASS/FAIL for each requirement.
   - All items should be green. If PHP version fails, go back to Step 2.
   - Click **Continue**.

3. **Step 2 — Database Setup**
   - Enter your database name, username, and password from Step 3.
   - Host: `localhost`, Port: `3306`
   - Click **Test & Continue** — the installer verifies the connection before proceeding.

4. **Step 3 — Install Schema**
   - The installer shows which SQL files will be applied.
   - Click **Install Schema** — creates all tables and applies all migrations.
   - No phpMyAdmin import needed.

5. **Step 4 — Seed World Content**
   - Click **Import Act 1 Content** — loads all zones, monsters, NPCs, items, skills, and quests.
   - Takes 5–30 seconds. A progress summary appears when done.

6. **Step 5 — Create Admin Account**
   - Enter your admin username, email, and a strong password.
   - Click **Create Admin & Finish**.

7. **Step 6 — Complete**
   - The installer locks itself. You'll see a confirmation with next steps.
   - The game is now live at `https://yourdomain.com/`.

---

## Step 5 — Verify

Visit:
```
https://yourdomain.com/api/health
```

You should see:
```json
{"ok": true, "data": {"db": "ok", "schema_version": 10, ...}}
```

If you see a 404:
- **Option A (public_html):** The root `.htaccess` isn't routing `/api/` correctly. Check that `.htaccess` is at `public_html/.htaccess` and that `mod_rewrite` is active on your host.
- **Option B (custom doc root):** Your document root is not pointing at `backend_php/public`.

If you see `"db": "unavailable"`: your database credentials in `config.php` are wrong.

---

## Step 6 — Set up cron (recommended, but optional)

> If cron is not available, the game uses automatic **pseudo-cron** to trigger monster
> respawns and world ticks on every poll request. This works without cron on all hosts.

If your Afrihost plan includes cPanel Cron:

1. cPanel → **Cron Jobs**.
2. Select every 5 minutes and enter the command:
   ```
   */5 * * * * /usr/local/bin/php /home/USERNAME/aethermoor/cron/tick.php >/dev/null 2>&1
   ```
3. Click **Add New Cron Job**.

---

## Step 7 — Tighten CORS (before going public)

In cPanel → **Environments** (or in cPanel PHP settings), add an environment variable:
```
CORS_ORIGINS=https://yourdomain.com
```

Or edit `backend_php/config/config.php` (created by the installer), find:
```php
'allowed_origins' => ['*'],
```
and change it to:
```php
'allowed_origins' => ['https://yourdomain.com'],
```

---

## Ongoing: Applying updates

When a new version is released:

### Files update
1. Upload the new files via File Manager (overwrite existing, keep your `config.php`).

### Database update (via admin panel — no phpMyAdmin needed)
1. Log in to the game as admin.
2. In the admin panel, go to **System → Database Migrations**.
3. You'll see a list of pending migrations with an **Apply All** button.
4. Click it. Done.

### Content update (via admin panel)
1. In the admin panel, go to **World Tools → Seed Content**.
2. Click the category button(s) for what changed (Zones, Monsters, Items, etc.).
3. Seeding is idempotent — running it again won't break anything.

---

## Backup procedure

1. **Database:** cPanel → **Backup** → Download a MySQL Database Backup. Do this weekly.
2. **Config file:** Download `backend_php/config/config.php` from File Manager. Store it safely — it contains your DB password and JWT secret.
3. **Content:** `world_data/` is part of the uploaded files — back it up with a full cPanel backup.

---

## Restore procedure

1. Upload files from your backup.
2. cPanel → phpMyAdmin → select DB → **Import** the `.sql` backup.
3. Ensure `backend_php/config/config.php` has correct credentials.
4. Verify `/api/health`.

---

## Common issues

| Symptom | Cause | Fix |
|---|---|---|
| `/api/health` returns 404 (Option A) | `mod_rewrite` not enabled or `.htaccess` not at public_html root | Confirm `.htaccess` is at `public_html/.htaccess` (not inside a subfolder). Contact host to confirm `AllowOverride All`. |
| `/api/health` returns 404 (Option B) | Document root not set to `backend_php/public` | cPanel → Domains → change document root |
| `/api/health` returns `"db":"unavailable"` | Wrong DB credentials | Re-run installer or edit `config.php` via File Manager |
| `/setup/` routes to old setup page | Old `setup/` folder at root overriding the rewrite | Ensure root `.htaccess` is present and `mod_rewrite` is active. The rewrite intercepts `/setup/` before `index.php` sees it. |
| `/setup/` shows 403 after install | `install.lock` exists — correct! | Installer is locked. If you need to reinstall, delete `backend_php/config/install.lock` and `backend_php/config/config.php`. |
| Sensitive directories return files instead of 403 | `.htaccess` missing or `AllowOverride None` on host | Confirm `.htaccess` is at public_html root. Ask host to enable `AllowOverride All` for your account. |
| Monsters never respawn | No cron, no recent player activity | Pseudo-cron fires on next game poll. Or add cPanel cron. |
| "PHP version fails" in installer | Wrong PHP selected | cPanel → MultiPHP Manager → select PHP 8.1+ |
| Session errors in installer | `session.save_path` not writable | cPanel → PHP Settings → set `session.save_path` to a writable folder |
| Content missing after install | Seed step failed silently | Admin panel → World Tools → Validate World → re-seed missing categories |
