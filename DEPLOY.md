# Aethermoor - Deployment Guide

## Quick Upload Setup

### 1. Upload All Files
Upload the entire `Aethermoor` folder contents to your web hosting root (public_html, www, or htdocs).

### 2. Initial Setup
Visit your domain:
```
https://yourdomain.com/setup/
```

### 3. Create Admin Account
Follow the setup wizard to create your admin account and database.

### 4. Play!
- **Website**: `https://yourdomain.com/`
- **Game**: `https://yourdomain.com/game`
- **Admin**: `https://yourdomain.com/admin`

---

## URL Routing

| URL | Destination | Purpose |
|-----|-------------|---------|
| `/` | `/website/index.html` | Landing page |
| `/setup/` | `/setup/index.php` | Server setup wizard |
| `/game` | `/frontend/index.html` | Game client |
| `/admin` | `/admin/index.html` | Admin panel |
| `/website/*` | Website files | Static pages |
| `/frontend/*` | Game client files | CSS, JS, assets |
| `/api/*` | Flask backend | Game API |
| `/downloads/*` | Download files | Client downloads |

---

## File Structure

```
your-hosting-root/
├── .htaccess           ← Main routing (critical!)
├── index.html          ← Redirects to /website/
├── index.php           ← PHP fallback
├── setup/
│   └── index.php       ← Setup wizard
├── admin/              ← Admin panel
├── backend/            ← Flask API (Python)
├── frontend/           ← Game client
├── website/            ← Landing pages
└── world_data/         ← Game data files
```

---

## Requirements

### For Full Functionality
- PHP 7.4+
- Python 3.8+
- Flask support (mod_wsgi or reverse proxy)

### For Static Game Only
- PHP 7.4+ (for setup wizard)
- The game can work in browser-only mode without Python

---

## Troubleshooting

### Setup page shows 404 or redirects to wrong page
1. Make sure `.htaccess` was uploaded (it's a hidden file)
2. Check your hosting supports Apache `.htaccess`
3. Try renaming to `.htaccess` if uploaded as `htaccess`

### "Server Not Configured" error
1. Run the setup wizard: `/setup/`
2. Make sure `backend/data/` directory is writable
3. Check that `backend/data/configured.json` was created

### Game won't load
- The game needs Flask backend running for full functionality
- Static-only mode works but without login/account features

---

## Hosting Recommendations

- **PythonAnywhere** - Full Python + Flask support
- **Railway** - Python app hosting
- **Render** - Python hosting with auto-deploy
- **VPS** (DigitalOcean, Linode, Vultr) - Full control
