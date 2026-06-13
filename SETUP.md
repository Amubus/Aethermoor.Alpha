# Aethermoor - Complete Server Setup Guide

Complete installation and configuration guide for Aethermoor on LiteSpeed hosting.

## Table of Contents
1. [LiteSpeed Python Configuration](#part-1-litespeed-python-configuration)
2. [File Structure](#part-2-file-structure)
3. [Database Setup](#part-3-database-setup)
4. [Character Sprite Generation](#part-4-character-sprite-generation)
5. [Testing](#part-5-testing)
6. [Troubleshooting](#part-6-troubleshooting)

---

## Part 1: LiteSpeed Python Configuration

### Step 1.1: Access LiteSpeed WebAdmin

1. Log into your hosting control panel (cPanel, DirectAdmin, or similar)
2. Find "LiteSpeed WebAdmin" or "Python Apps" 
3. Navigate to: **External App** → **Add an Application**

### Step 1.2: Configure Python Application

| Setting | Value |
|---------|-------|
| Name | `python_aethermoor` |
| Address | `uds://home/username/public_html/backend/` |
| Command | `/usr/local/bin/python3:uwsgi` |
| Instances | `1` |
| Run As | `username:username` (replace with your actual username) |

**Environment Variables:**
```
PYTHONHOME=/usr/local
LD_LIBRARY_PATH=/usr/local/lib
```

**Advanced Settings:**
| Setting | Value |
|---------|-------|
| Startup File | `passenger_wsgi.py` |
| PID File | `tmp/python.pid` |
| Log File | `logs/python.log` |

### Step 1.3: Configure Virtual Host

1. Go to **Virtual Hosts** → Select your domain
2. Under **General** tab:
   - **Document Root:** `/home/username/public_html/frontend`
   - **Application:** Select `python_aethermoor` from dropdown
3. Under **Routing** tab, add rule:
   - **URI:** `/backend/*`
   - **Handler:** WebSocket

### Step 1.4: Application Entry Point

Create `passenger_wsgi.py` in your `public_html/backend/` folder:

```python
import sys
sys.path.insert(0, '/home/username/public_html/backend')
from app import create_app as application
```

---

## Part 2: File Structure

Upload the following folder structure to your server:

```
public_html/
├── backend/
│   ├── app.py
│   ├── config.py
│   ├── passenger_wsgi.py
│   ├── generate_sprites.py
│   ├── init_database.py
│   └── data/
│       └── aethermoor.db
├── frontend/
│   └── (all frontend files)
└── setup/
    ├── install.php
    ├── fix_db.php
    ├── promote_admin.php
    └── clear_sessions.php
```

---

## Part 3: Database Setup

### Option A: Using the Install Wizard (Recommended)

1. Visit: `https://aethermoor.tech/setup/install.php`
2. Follow the step-by-step wizard
3. The wizard will:
   - Check file structure
   - Fix database schema
   - Promote your admin account
   - Guide you through sprite generation

### Option B: Manual Setup

#### Step 3.1: Initialize Database

If your hosting has Python script runner, create a PHP script:

```php
<?php
// init_db_runner.php
header('Content-Type: text/plain');
echo "Initializing database...\n";
echo shell_exec('cd /home/aetherz1l2j4/public_html/backend && /usr/local/bin/python3 init_database.py 2>&1');
echo "\nDone.";
?>
```

Or run via SSH:
```bash
cd /home/aetherz1l2j4/public_html/backend
python3 init_database.py
```

#### Step 3.2: Fix Database Schema

Upload and visit: `https://aethermoor.tech/setup/fix_db.php`

This adds missing columns:
- `users.admin_level`
- `characters.class_primary`
- `admin_audit_log.timestamp`

#### Step 3.3: Admin Account (Automatic)

When you create your admin account via the setup wizard or `/api/setup/admin` endpoint, it is automatically assigned:
- `is_admin = True`
- `admin_level = 2`

You do NOT need to run promote_admin.php separately.

**Note:** If you create a regular user account and later need to promote it to admin, use:
```
https://aethermoor.tech/setup/promote_admin.php?message=YourUsername
```

---

## Part 4: Character Sprite Generation

### Option A: From Admin Panel (Recommended)

1. Log into admin panel: `https://aethermoor.tech/admin/`
2. Go to **Model Generator** section
3. Click **"Generate Base Class Sprites"** button
4. The server will generate sprites for all 8 classes:
   - Warrior
   - Mage
   - Rogue
   - Ranger
   - Paladin
   - Necromancer
   - Druid
   - Monk

### Option B: Via Command Line

```bash
cd /home/aetherz1l2j4/public_html/backend
python3 generate_sprites.py
```

### Option C: Via Browser

Visit: `https://aethermoor.tech/backend/generate_sprites`

### Generated Files

Sprites are saved to: `frontend/assets/sprites/classes/`

| File | Description |
|------|-------------|
| `warrior.png` | Default warrior sprite |
| `mage.png` | Default mage sprite |
| `all_classes.png` | Master sprite sheet |
| `manifest.json` | Sprite metadata |

### Requirements for Sprite Generation

The sprite generator requires Pillow (Python Imaging Library):

```bash
pip install Pillow
```

---

## Part 5: Testing

### Test Game Website
Visit: `https://aethermoor.tech/`

### Test Admin Panel
1. Visit: `https://aethermoor.tech/admin/`
2. Log in with your admin credentials
3. Test creating an item
4. Test creating a character

### Test Sprite Generation
1. Go to Model Generator in admin panel
2. Click "Check Sprite Status"
3. You should see generated sprite count

---

## Part 6: Troubleshooting

### "Access Denied" on Create Item
This should NOT happen if you created your admin via the setup wizard, as it automatically sets `admin_level = 2`.

If it happens for your admin account, run:
```
https://aethermoor.tech/setup/promote_admin.php?message=YourUsername
```

### Database Error: No such column
Run the fix_db.php script:
```
https://aethermoor.tech/setup/fix_db.php
```

### Python App Not Starting
1. Check logs at `logs/python.log`
2. Verify passenger_wsgi.py is correct
3. Ensure Python path is correct

### Sprite Generation Fails
1. Ensure Pillow is installed: `pip install Pillow`
2. Check write permissions on `frontend/assets/sprites/classes/`

### Clear All Sessions (Force Logout Everyone)
Visit: `https://aethermoor.tech/setup/clear_sessions.php`

---

## Admin Permission Levels

| Level | Role | Permissions |
|-------|------|------------|
| 0 | player | No admin access |
| 1 | mod | View users, characters, reports |
| 2 | admin | Full access except superadmin |
| 3 | superadmin | Everything including settings |

### To Change Permissions
The admin panel checks `admin_level` (integer) instead of `role` (string).

---

## File Descriptions

### Backend Files
| File | Purpose |
|------|---------|
| `app.py` | Main Flask application |
| `config.py` | Database and app configuration |
| `passenger_wsgi.py` | LiteSpeed entry point |
| `init_database.py` | Creates all database tables |
| `generate_sprites.py` | Generates character sprites |
| `routes/admin.py` | All admin API endpoints |

### Setup Scripts
| File | Purpose |
|------|---------|
| `install.php` | Complete installation wizard |
| `fix_db.php` | Fixes missing database columns |
| `promote_admin.php` | Manually promotes existing user to admin (normally automatic) |
| `clear_sessions.php` | Invalidates all sessions |

---

## Quick Start Checklist

- [ ] Configure LiteSpeed Python App
- [ ] Set Document Root to frontend
- [ ] Upload all files
- [ ] Run install.php wizard
- [ ] Test admin login
- [ ] Generate character sprites
- [ ] Test game functionality
