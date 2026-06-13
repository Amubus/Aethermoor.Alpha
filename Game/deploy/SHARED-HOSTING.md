# Fallen Empire - Shared Linux Hosting Deployment
## Compatible with cPanel, Plesk, DirectAdmin, and basic VPS

---

## Overview

This deployment is designed for **shared hosting environments** where:
- ❌ No Docker support
- ❌ No root/sudo access  
- ✅ SSH access available
- ✅ SSH access with tmux/screen for background processes
- ⚠️ Port restrictions (usually only 80/443 or single custom port)

---

## Architecture Options

### Option 1: Single Port Mode (Recommended for Shared Hosting)
All servers run on a single port using path-based routing:
- `GET /auth/*` → Authentication
- `GET /game/*` → Game Server  
- `GET /lobby/*` → Lobby Server

### Option 2: Subdomain Mode (If Multiple Ports Available)
- `auth.yourdomain.com` → Auth Server
- `game.yourdomain.com` → Game Server
- `lobby.yourdomain.com` → Lobby Server

---

## Step 1: Server Requirements

| Requirement | Minimum | Recommended |
|-------------|---------|-------------|
| RAM | 2 GB | 4 GB |
| CPU | 1 core | 2 cores |
| Disk | 10 GB | 20 GB |
| OS | Ubuntu 20.04 | Ubuntu 22.04 |

---

## Step 2: Upload Files

```bash
# Upload to your home directory
cd ~
mkdir -p fallen-empire
cd fallen-empire

# Upload the deploy folder contents via SFTP
# Or clone from git
git clone <your-repo> .
```

---

## Step 3: Install Dependencies

```bash
# Install .NET Runtime (as non-root user)
mkdir -p ~/.dotnet
cd ~

curl -sSL https://dot.net/v1/dotnet-install.sh -o dotnet-install.sh
chmod +x dotnet-install.sh
./dotnet-install.sh --channel 10.0 --runtime dotnet --install-dir ~/.dotnet

# Add to PATH (add to ~/.bashrc)
echo 'export PATH="$PATH:$HOME/.dotnet"' >> ~/.bashrc
source ~/.bashrc

# Verify installation
dotnet --version
```

---

## Step 4: Database Setup

### Using Hosting Provider's MySQL/PostgreSQL:
```bash
# Create database via hosting panel, then:
mysql -u username -p fallen_empire < database/mysql/schema.sql
# OR
psql -U username -d fallen_empire -f database/postgresql/schema.sql
```

### Using SQLite (Simpler - No Database Server Needed):
```bash
# Create data directory
mkdir -p ~/fallen-empire/data

# Create SQLite database
sqlite3 ~/fallen-empire/data/fallen_empire.db < database/sqlite/schema.sql
```

---

## Step 5: Configuration

```bash
cd ~/fallen-empire/deploy

# Copy environment template
cp .env.shared-hosting .env
nano .env
```

Edit `.env` with your values:
```env
# Database (use SQLite for simplest setup)
DB_TYPE=sqlite
DB_PATH=/home/username/fallen-empire/data/fallen_empire.db

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET=your-super-secret-key-here
JWT_EXPIRY_HOURS=24

# Server (use single port for shared hosting)
SERVER_PORT=8080
USE_SINGLE_PORT=true
```

---

## Step 6: Build Servers

```bash
cd ~/fallen-empire

# Build all servers
dotnet publish server/auth-server/auth-server.csproj -c Release -o ./publish/auth-server
dotnet publish server/game-server/game-server.csproj -c Release -o ./publish/game-server  
dotnet publish server/lobby-server/lobby-server.csproj -c Release -o ./publish/lobby-server
```

---

## Step 7: Run Servers

### Using tmux (Recommended for Shared Hosting):

```bash
# Start tmux session
tmux new -s fallen-empire

# Run each server in separate windows
# Press Ctrl+b then c to create new window

# Window 1 - Auth Server (runs in background)
cd ~/fallen-empire/publish/auth-server
dotnet auth-server.dll --urls=http://localhost:5001

# Window 2 - Game Server  
cd ~/fallen-empire/publish/game-server
dotnet game-server.dll --urls=http://localhost:5002

# Window 3 - Lobby Server
cd ~/fallen-empire/publish/lobby-server
dotnet lobby-server.dll --urls=http://localhost:5003

# Detach from tmux: Ctrl+b then d
# Reattach: tmux attach -t fallen-empire
```

### Using nohup (Alternative):

```bash
cd ~/fallen-empire/publish/auth-server
nohup dotnet auth-server.dll --urls=http://localhost:5001 > ../logs/auth.log 2>&1 &

cd ~/fallen-empire/publish/game-server
nohup dotnet game-server.dll --urls=http://localhost:5002 > ../logs/game.log 2>&1 &

cd ~/fallen-empire/publish/lobby-server
nohup dotnet lobby-server.dll --urls=http://localhost:5003 > ../logs/lobby.log 2>&1 &
```

---

## Step 8: Configure Reverse Proxy

### Option A: .htaccess (cPanel Shared Hosting)

Create `public_html/.htaccess`:
```apache
# Enable rewrite engine
RewriteEngine On

# Auth Server
RewriteRule ^api/auth/(.*)$ http://localhost:5001/api/auth/$1 [P,L]
RewriteRule ^auth/(.*)$ http://localhost:5001/$1 [P,L]

# Game Server  
RewriteRule ^api/game/(.*)$ http://localhost:5002/api/game/$1 [P,L]
RewriteRule ^game/(.*)$ http://localhost:5002/$1 [P,L]

# Lobby Server
RewriteRule ^api/lobby/(.*)$ http://localhost:5003/api/lobby/$1 [P,L]
RewriteRule ^lobby/(.*)$ http://localhost:5003/$1 [P,L]
```

### Option B: Nginx Proxy (VPS/Better Hosting)

Create nginx config:
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location /auth/ {
        proxy_pass http://localhost:5001/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    
    location /game/ {
        proxy_pass http://localhost:5002/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    
    location /lobby/ {
        proxy_pass http://localhost:5003/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## Step 9: Auto-Start Setup

### Using crontab:
```bash
crontab -e

# Add lines:
@reboot cd ~/fallen-empire && ./start-servers.sh
```

Create `start-servers.sh`:
```bash
#!/bin/bash
cd ~/fallen-empire/publish/auth-server
dotnet auth-server.dll --urls=http://localhost:5001 &
cd ~/fallen-empire/publish/game-server
dotnet game-server.dll --urls=http://localhost:5002 &
cd ~/fallen-empire/publish/lobby-server
dotnet lobby-server.dll --urls=http://localhost:5003 &
```

---

## Port Reference

If your host allows custom ports, default ports are:
- 5001: Auth Server
- 5002: Game Server
- 5003: Lobby Server
- 5004: Shop Server
- 5005: Forum Server

---

## Troubleshooting

### "Port already in use"
```bash
# Find and kill process using port
lsof -i :5001
kill -9 <PID>
```

### "Database connection failed"
- Check DB_PATH in .env
- Verify database file exists
- Check file permissions: `chmod 644 ~/fallen-empire/data/fallen_empire.db`

### "Server won't start"
```bash
# Check logs
tail -f ~/fallen-empire/logs/*.log

# Check if .NET is in PATH
echo $PATH
which dotnet
```

### "502 Bad Gateway"
- Ensure servers are running: `ps aux | grep dotnet`
- Check firewall: `sudo ufw allow 5001`

---

## Maintenance

### Stop Servers:
```bash
pkill -f "dotnet.*auth-server"
pkill -f "dotnet.*game-server"  
pkill -f "dotnet.*lobby-server"
```

### Update:
```bash
# Pull new code
git pull

# Rebuild
dotnet publish ...

# Restart
./restart-servers.sh
```

### Backup:
```bash
# Backup database
cp ~/fallen-empire/data/fallen_empire.db ~/backup/fe_$(date +%Y%m%d).db
```

---

## Support
Check hosting provider documentation for:
- Available ports
- SSH access
- Database management
- Cron job setup