# Aethermoor - Shared Hosting Deployment Guide

## Prerequisites

- Shared hosting account with Node.js support
- MySQL/PostgreSQL database
- Domain name (optional but recommended)
- SSH access (preferred) or cPanel File Manager

---

## Step 1: Prepare Your Hosting Environment

### Check Requirements
Ensure your shared hosting supports:
- Node.js 18+ (check with `node --version`)
- npm or yarn package manager
- MySQL 5.7+ or PostgreSQL 12+
- WebSocket support (for chat server)
- Cron job support (for scheduled tasks)

### Create Database
1. Log into your hosting control panel (cPanel, Plesk, etc.)
2. Navigate to **MySQL Databases** or **PostgreSQL Databases**
3. Create a new database: `aethermoor`
4. Create a database user with a strong password
5. Grant all privileges to the user on the database
6. Note the connection details:
   - Host (usually `localhost` or an IP)
   - Database name
   - Username
   - Password

---

## Step 2: Upload Project Files

### Via SSH (Recommended)
```bash
# Connect to your hosting
ssh username@yourdomain.com

# Navigate to your web directory
cd ~/public_html

# Clone or upload your project
# If using git:
git clone https://github.com/yourusername/aethermoor.git .
# If uploading manually:
# Use SCP or SFTP to upload all files
```

### Via cPanel File Manager
1. Compress your project into a ZIP file
2. Upload via File Manager
3. Extract in the target directory

---

## Step 3: Install Dependencies

```bash
# Navigate to each server directory and install
cd server/login && npm install --production
cd ../game && npm install --production
cd ../chat && npm install --production
cd ../../admin && npm install --production
cd ../client && npm install --production
```

---

## Step 4: Environment Configuration

Create `.env` files for each server:

### Login Server (`server/login/.env`)
```env
NODE_ENV=production
PORT=3001
DB_HOST=localhost
DB_NAME=aethermoor
DB_USER=aethermoor_user
DB_PASSWORD=your_secure_password
JWT_SECRET=generate_a_long_random_string_here
RSA_PRIVATE_KEY_PATH=./keys/private.pem
RSA_PUBLIC_KEY_PATH=./keys/public.pem
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=10
SESSION_DURATION_MS=1800000
```

### Game Server (`server/game/.env`)
```env
NODE_ENV=production
PORT=3002
DB_HOST=localhost
DB_NAME=aethermoor
DB_USER=aethermoor_user
DB_PASSWORD=your_secure_password
WORLD_DATA_PATH=../../world_data
TRANSACTION_LOG_PATH=./logs/transactions.log
CRASH_RECOVERY_ENABLED=true
MAX_PLAYERS_PER_INSTANCE=100
ZONE_TICK_RATE_MS=100
MONSTER_SPAWN_CHECK_MS=5000
```

### Chat Server (`server/chat/.env`)
```env
NODE_ENV=production
PORT=3003
DB_HOST=localhost
DB_NAME=aethermoor
DB_USER=aethermoor_user
DB_PASSWORD=your_secure_password
WS_HEARTBEAT_INTERVAL_MS=30000
MAX_MESSAGE_LENGTH=500
CHAT_HISTORY_LIMIT=100
```

### Admin Panel (`admin/.env`)
```env
NODE_ENV=production
PORT=3004
API_URL=https://api.yourdomain.com
ADMIN_SECRET=another_long_random_string
```

---

## Step 5: Database Setup

Run the database schema:

```bash
# Connect to your database
mysql -h localhost -u aethermoor_user -p aethermoor < docs/database-schema.sql

# Or if using PostgreSQL
psql -h localhost -U aethermoor_user -d aethermoor -f docs/database-schema.sql
```

If you don't have command-line access, use phpMyAdmin or your hosting's database tool to import the schema.

---

## Step 6: Generate Encryption Keys

```bash
# Generate RSA key pair
openssl genrsa -out server/login/keys/private.pem 2048
openssl rsa -in server/login/keys/private.pem -pubout -out server/login/keys/public.pem
```

Store these securely. You'll need to rotate them periodically (see Security docs).

---

## Step 7: SSL Setup

### Using Let's Encrypt (Free)
```bash
# If your hosting supports certbot
certbot certonly --webroot -w /home/username/public_html -d yourdomain.com -d api.yourdomain.com
```

### Using Hosting Provider's SSL
1. Go to your hosting control panel
2. Navigate to **SSL/TLS** section
3. Enable **AutoSSL** or upload your certificate
4. Force HTTPS redirect in `.htaccess`:

```apache
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

---

## Step 8: Start Servers

### Using PM2 (Recommended)
```bash
# Install PM2 globally
npm install -g pm2

# Start all servers
pm2 start server/login/index.js --name "aethermoor-login"
pm2 start server/game/index.js --name "aethermoor-game"
pm2 start server/chat/index.js --name "aethermoor-chat"
pm2 start admin/index.js --name "aethermoor-admin"

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

### Using cPanel Node.js App Manager
1. Go to **Setup Node.js App** in cPanel
2. Create a new app for each server
3. Set the application root, startup file, and port
4. Enable "Passenger" for each app

---

## Step 9: Configure Reverse Proxy

Create `.htaccess` in your web root:

```apache
RewriteEngine On

# Login Server API
RewriteRule ^auth/(.*)$ http://localhost:3001/$1 [P,L]

# Game Server API
RewriteRule ^game/(.*)$ http://localhost:3002/$1 [P,L]

# Admin Panel
RewriteRule ^admin/(.*)$ http://localhost:3004/$1 [P,L]

# WebSocket proxy for chat
RewriteRule ^chat/(.*)$ ws://localhost:3003/$1 [P,L]

# Client (static files)
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^(.*)$ client/index.html [L]
```

---

## Step 10: Backup Strategy

### Automated Database Backups
```bash
# Add to crontab (daily at 2 AM)
0 2 * * * mysqldump -u aethermoor_user -p'password' aethermoor | gzip > /home/username/backups/db_$(date +\%Y\%m\%d).sql.gz

# Keep only last 30 days
0 3 * * * find /home/username/backups/ -name "db_*.sql.gz" -mtime +30 -delete
```

### File Backups
```bash
# Weekly backup of world data and configs
0 4 * * 0 tar -czf /home/username/backups/world_data_$(date +\%Y\%m\%d).tar.gz world_data/
```

### Transaction Log Backups
```bash
# Daily transaction log backup
0 5 * * * cp server/game/logs/transactions.log /home/username/backups/transactions_$(date +\%Y\%m\%d).log
```

---

## Step 11: Monitoring

### Health Check Script
Create `healthcheck.sh`:
```bash
#!/bin/bash
SERVERS=("3001" "3002" "3003" "3004")
for port in "${SERVERS[@]}"; do
    if ! curl -s --max-time 5 http://localhost:$port/health > /dev/null; then
        echo "Server on port $port is DOWN" | mail -s "Aethermoor Alert" admin@yourdomain.com
        pm2 restart "aethermoor-$(get_name $port)"
    fi
done
```

### Cron Job for Health Checks
```bash
*/5 * * * * /home/username/healthcheck.sh
```

### Log Monitoring
```bash
# View recent errors
tail -f server/game/logs/error.log
tail -f server/login/logs/error.log
```

---

## Troubleshooting

### Server Won't Start
```bash
# Check Node.js version
node --version

# Check if port is in use
netstat -tlnp | grep 3001

# Check logs
pm2 logs aethermoor-login
```

### Database Connection Failed
- Verify credentials in `.env`
- Check if database user has correct permissions
- Ensure database host is correct (localhost vs IP)

### WebSocket Not Working
- Ensure your hosting supports WebSocket connections
- Check firewall rules for the chat server port
- Verify reverse proxy configuration for WSS

### High Memory Usage
```bash
# Check memory usage
pm2 monit

# Restart if needed
pm2 restart all
```

---

## Scaling on Shared Hosting

### Limitations
- Shared hosting has resource limits (CPU, RAM, connections)
- WebSocket connections may be limited
- No root access for system-level optimizations

### Workarounds
- Use PM2 cluster mode for the game server
- Implement connection pooling for database
- Cache JSON world data in memory
- Use CDN for static client files
- Consider upgrading to VPS when player count grows
