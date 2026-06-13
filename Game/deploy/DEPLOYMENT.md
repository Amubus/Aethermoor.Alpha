# Fallen Empire - Deployment Guide
## For Shared Hosting (Linux VPS/Dedicated Server)

### Prerequisites
- Linux server (Ubuntu 20.04+ recommended)
- Docker & Docker Compose
- 4GB+ RAM
- 20GB+ disk space
- Domain name (optional, for HTTPS)

---

## Quick Start (Docker Compose)

### 1. Upload Files
Upload the entire `Aethermoor/Game` folder to your server, or clone from git:
```bash
git clone <your-repo-url>
cd Game/deploy
```

### 2. Configure Environment
```bash
cp .env.example .env
nano .env  # Edit with your values
```

### 3. Start Services
```bash
docker-compose up -d
```

### 4. Verify Services
```bash
docker-compose ps
curl http://localhost:8081/health  # Auth server
curl http://localhost:8080/health  # Game server
```

---

## Manual Deployment (Without Docker)

If your host doesn't support Docker:

### 1. Install .NET Runtime
```bash
# Ubuntu/Debian
wget https://dot.net/v1/dotnet-install.sh -O dotnet-install.sh
chmod +x dotnet-install.sh
./dotnet-install.sh --channel 10.0 --runtime dotnet

# Add to PATH
echo 'export PATH="$PATH:$HOME/.dotnet"' >> ~/.bashrc
source ~/.bashrc
```

### 2. Install PostgreSQL
```bash
# Ubuntu
sudo apt update
sudo apt install postgresql postgresql-contrib

# Configure
sudo -u postgres psql
CREATE USER fe_admin WITH PASSWORD 'YourPassword';
CREATE DATABASE fallen_empire OWNER fe_admin;
\q

# Import schema
psql -U fe_admin -d fallen_empire -f ../database/postgresql/schema.sql
```

### 3. Install Redis
```bash
sudo apt install redis-server
sudo systemctl enable redis-server
sudo systemctl start redis-server
```

### 4. Build & Run Servers
```bash
# Build all servers
cd ../server/game-server && dotnet publish -c Release
cd ../auth-server && dotnet publish -c Release
cd ../lobby-server && dotnet publish -c Release
cd ../shop-server && dotnet publish -c Release
cd ../forum-server && dotnet publish -c Release

# Run each server (use systemd for production)
dotnet /path/to/game-server.dll --urls=http://0.0.0.0:8080
dotnet /path/to/auth-server.dll --urls=http://0.0.0.0:8081
```

---

## Port Configuration

| Service     | Port | Purpose              |
|-------------|------|---------------------|
| Game Server | 8080 | Main gameplay       |
| Auth Server | 8081 | Login/Registration  |
| Lobby Server| 8082 | Character selection |
| Shop Server | 8083 | In-game store       |
| Forum Server| 8084 | Community forums   |
| PostgreSQL  | 5432 | Database            |
| Redis       | 6379 | Caching/Sessions    |

---

## Firewall Configuration
```bash
# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# If direct access needed (not via Nginx):
# sudo ufw allow 8080/tcp
# sudo ufw allow 8081/tcp
# etc.

sudo ufw enable
```

---

## HTTPS Setup (Let's Encrypt)
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get certificate (replace with your domain)
sudo certbot --nginx -d yourdomain.com -d api.yourdomain.com

# Auto-renewal (Certbot handles this automatically)
```

---

## Monitoring & Logs

### View Logs
```bash
docker-compose logs -f auth-server
docker-compose logs -f game-server
```

### Check Service Health
```bash
curl http://localhost:8080/health
curl http://localhost:8081/health
```

### Resource Usage
```bash
docker stats
```

---

## Troubleshooting

### Database Connection Failed
- Check PostgreSQL is running: `sudo systemctl status postgresql`
- Verify credentials in .env file
- Check防火墙: `sudo ufw allow 5432`

### Server Won't Start
- Check logs: `docker-compose logs <service-name>`
- Verify .env configuration
- Ensure ports are not in use: `netstat -tulpn | grep 808`

### Performance Issues
- Increase container resources in docker-compose.yml
- Configure PostgreSQL max_connections
- Enable Redis caching

---

## Backup & Maintenance

### Database Backup
```bash
# Automated daily backup (add to crontab)
0 2 * * * pg_dump -U fe_admin fallen_empire > /backup/fe_$(date +\%Y\%m\%d).sql
```

### Update Server
```bash
git pull
docker-compose build
docker-compose up -d
```

---

## Support
- Check game server logs for errors
- Verify all environment variables are set
- Ensure database schema is imported correctly