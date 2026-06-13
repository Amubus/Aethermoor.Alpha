# The Fallen Empire - Build Instructions

## Prerequisites

- **.NET 10 SDK** - https://dotnet.microsoft.com/download/dotnet/10.0
- **Node.js 20+** - https://nodejs.org/
- **MongoDB 7+** - https://www.mongodb.com/try/download/community
- **PostgreSQL 16+** - https://www.postgresql.org/download/
- **Redis 7+** - https://redis.io/download/

## Building the Project

### 1. Restore Dependencies

```bash
# Restore .NET dependencies
cd server/auth-server
dotnet restore

cd ../game-server
dotnet restore

# Repeat for other server projects...

# Install Node.js dependencies
cd web/admin-panel
npm install
```

### 2. Build Server

```bash
# Build all servers
cd server
dotnet build --configuration Release

# Or build individual server
cd auth-server
dotnet build -c Release
```

### 3. Build Client

```bash
# Build client (requires MonoGame templates)
cd client
dotnet build -c Release

# For development
dotnet build -c Debug
```

### 4. Setup Databases

```bash
# Run database setup script
cd database
chmod +x setup.sh
./setup.sh
```

### 5. Configure

Edit `appsettings.json` with:
- Database connection strings
- JWT secret key
- SMTP settings

### 6. Run Servers

```bash
# Terminal 1 - Auth Server
cd server/auth-server
dotnet run

# Terminal 2 - Game Server
cd server/game-server
dotnet run

# Terminal 3 - Lobby Server (optional)
cd server/lobby-server
dotnet run

# Terminal 4 - Admin Panel
cd web/admin-panel
npm run dev
```

## Project Structure

```
FallenEmpire.sln          # Main solution
├── client/               # MonoGame client
├── server/
│   ├── auth-server/      # Authentication API
│   ├── game-server/     # Game logic server
│   ├── lobby-server/    # Lobby/matching
│   ├── forum-server/    # Forum API
│   ├── shop-server/     # Shop API
│   └── shared/          # Shared code
├── web/
│   └── admin-panel/     # React admin panel
├── database/           # Database scripts
└── Data/               # Game data (JSON)
```

## Configuration

### Client (appsettings.json)
- Server address and ports
- Graphics settings
- Audio volumes

### Server (appsettings.json)
- Database connections
- JWT configuration
- Security settings
- SMTP for emails

## Troubleshooting

### Build Errors
- Ensure .NET 10 SDK is installed
- Ensure all NuGet packages restore correctly
- Check for missing MonoGame templates

### Connection Errors
- Verify MongoDB/PostgreSQL/Redis are running
- Check connection strings in appsettings.json
- Verify firewall settings

### Runtime Errors
- Check logs in `logs/` directory
- Verify all databases are initialized
- Ensure correct ports are available

## Notes

- Client requires Windows for initial build (MonoGame limitation)
- Server can run on Windows/Linux
- Admin panel requires Node.js 20+