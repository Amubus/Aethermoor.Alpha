# Aethermoor — Afrihost Deployment Guide (Phase 1.5 · Task 9)

> A step-by-step guide written for a **non-developer**. Follow in order. Where it
> says "ask your developer," that step needs a one-time technical hand.

## What you need first
- An Afrihost shared-hosting account with **cPanel**.
- **PHP 8.1+** selectable in cPanel (MultiPHP Manager).
- The Aethermoor files (this project).

---

## 1. Upload the files
1. In cPanel open **File Manager**.
2. Upload the project so that the folder structure is preserved. Recommended:
   - Put the **whole project** in a folder **above** `public_html`
     (e.g. `/home/USER/aethermoor/`).
   - Point your domain's document root at `…/aethermoor/backend_php/public`
     (cPanel → **Domains** → set Document Root), **or** ask your developer to add an
     `.htaccess` alias mapping `/api` to `backend_php/public`.
3. Make sure these stay **out of the public web folder**: `backend_php/src`,
   `backend_php/config`, `world_data`, `database`, `migration` (the project layout
   already separates `public/` for this reason).

## 2. Create the database
1. cPanel → **MySQL Databases**.
2. Create a database (note the full name, e.g. `useracct_aethermoor`).
3. Create a database **user** with a **strong password** (use the generator).
4. **Add the user to the database** with **All Privileges**.
5. Write down: DB **name**, **user**, **password**, host (`localhost`), port (`3306`).

## 3. Run the installer (one time)
1. In File Manager, go to `backend_php/config/` and create a file named
   `INSTALL_TOKEN` containing any random text (e.g. `mysecret-20260614`).
2. Open a Terminal (cPanel → **Terminal**) — or ask your developer — and run:
   ```
   php /home/USER/aethermoor/setup/install.php --token=mysecret-20260614 \
     --db-host=localhost --db-port=3306 --db-name=useracct_aethermoor \
     --db-user=useracct_dbuser --db-pass="YOUR_DB_PASSWORD" \
     --admin-user=admin --admin-email=you@example.com --admin-pass="YOUR_ADMIN_PASSWORD"
   ```
3. You should see `== INSTALL COMPLETE ==` with row counts.
4. **Delete the `setup/` folder** afterward (the installer also locks itself).

## 4. Set up the cron job (keeps the world alive)
cPanel → **Cron Jobs** → add (every 5 minutes):
```
*/5 * * * * /usr/bin/php /home/USER/aethermoor/cron/tick.php >/dev/null 2>&1
```

## 5. Permissions
- Folders `755`, files `644` is fine.
- `backend_php/storage/logs` and `…/cache` must be **writable** (755/775).
- `backend_php/config/config.php` should **not** be world-writable after install.

## 6. Verify it works
- Visit `https://yourdomain/api/health` — you should see
  `{"ok":true,"data":{"db":"ok","schema_version":2,...}}`.
- Log in to the admin/game with the admin account you created.

## 7. Environment variables (optional, recommended)
The installer writes credentials into `backend_php/config/config.php`. For extra
safety you can instead set them as environment variables in cPanel and keep
`config.php` secret-light. Also set:
- `CORS_ORIGINS=https://yourdomain` (replace the dev default `*`).
- `APP_ENV=production` (it already defaults to this).

---

## Backup procedure
1. **Database:** cPanel → **Backup** → *Download a MySQL Database Backup* (do this on a schedule).
2. **Files:** download `world_data/` (content) and `backend_php/config/config.php` (secrets) — keep secrets safe and private.
3. Optional: full cPanel backup weekly.

## Restore procedure
1. Recreate the DB + user (step 2).
2. cPanel → **phpMyAdmin** → select DB → **Import** your `.sql` backup.
3. Restore files; ensure `config.php` matches the DB credentials.
4. Check `…/api/health`.

## Upgrade procedure (new version)
1. **Back up first** (DB + files).
2. Upload the new code (keep your `config.php`, `world_data/`, and any uploads).
3. If the new version adds DB changes, run pending migrations:
   ```
   # apply any new database/migrations/*.sql via phpMyAdmin Import, or ask your developer
   ```
4. Verify `…/api/health` shows the new `schema_version`.

## Rollback procedure
1. Restore the **previous** code files from your backup.
2. If the DB schema changed, restore the **previous** database backup.
3. Verify `…/api/health`.

> Keep at least the **last 2** backups so you can always roll back one version.

## Common issues
- **`/api/health` 404** → document root not pointing at `backend_php/public`, or `.htaccess`/`mod_rewrite` off. Ask your developer.
- **`db:"unavailable"`** → wrong DB credentials in `config.php`, or DB user not added to the DB.
- **Monsters never respawn** → cron job not set (step 4).
- **"Already installed"** when you wanted a fresh install → remove `backend_php/config/install.lock` and `config.php`, recreate the DB, recreate `INSTALL_TOKEN`.
