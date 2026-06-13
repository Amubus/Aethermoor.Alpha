# Database Setup Script for The Fallen Empire
# Run this script to initialize all databases on Windows
# Requirements: MongoDB, PostgreSQL, Redis, MySQL installed

param(
    [switch]$SkipMongoDB,
    [switch]$SkipPostgreSQL,
    [switch]$SkipRedis,
    [switch]$SkipMySQL,
    [switch]$CreateDataDirs
)

$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "The Fallen Empire - Database Setup" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DataPath = Join-Path $ProjectRoot "database\data"
$LogsPath = Join-Path $ProjectRoot "database\logs"

# Color codes for output
function Write-Green { param($Message) Write-Host $Message -ForegroundColor Green }
function Write-Yellow { param($Message) Write-Host $Message -ForegroundColor Yellow }
function Write-Red { param($Message) Write-Host $Message -ForegroundColor Red }

# Check if command exists
function Test-Command {
    param($Command)
    $null = Get-Command $Command -ErrorAction SilentlyContinue
    return $null -ne $null
}

# Create data directories
if ($CreateDataDirs -or $true) {
    Write-Host "Creating data directories..." -ForegroundColor Yellow
    $dirs = @("mongodb", "postgresql", "redis", "mysql")
    foreach ($dir in $dirs) {
        $path = Join-Path $DataPath $dir
        if (-not (Test-Path $path)) {
            New-Item -ItemType Directory -Path $path -Force | Out-Null
            Write-Host "  Created: $path" -ForegroundColor Gray
        }
    }
    if (-not (Test-Path $LogsPath)) {
        New-Item -ItemType Directory -Path $LogsPath -Force | Out-Null
        Write-Host "  Created: $LogsPath" -ForegroundColor Gray
    }
    Write-Host ""
}

# Check prerequisites
Write-Host "Checking prerequisites..." -ForegroundColor Yellow

$MongoDBInstalled = Test-Command "mongod"
$PostgreSQLInstalled = Test-Command "psql"
$RedisInstalled = Test-Command "redis-server"
$MySQLInstalled = Test-Command "mysql"

if ($MongoDBInstalled) { Write-Green "  [OK] MongoDB found" }
else { Write-Red "  [FAIL] MongoDB not found - install from https://mongodb.com" }

if ($PostgreSQLInstalled) { Write-Green "  [OK] PostgreSQL found" }
else { Write-Red "  [FAIL] PostgreSQL not found - install from https://postgresql.org" }

if ($RedisInstalled) { Write-Green "  [OK] Redis found" }
else { Write-Red "  [FAIL] Redis not found - install from https://redis.io" }

if ($MySQLInstalled) { Write-Green "  [OK] MySQL found" }
else { Write-Yellow "  [WARN] MySQL not found (optional for forum)" }

Write-Host ""

# Setup MongoDB
if (-not $SkipMongoDB -and $MongoDBInstalled) {
    Write-Host "Setting up MongoDB..." -ForegroundColor Yellow
    
    $MongoDataPath = Join-Path $DataPath "mongodb"
    $MongoLogPath = Join-Path $LogsPath "mongodb.log"
    
    # Check if MongoDB is already running
    $mongoRunning = Get-Process mongod -ErrorAction SilentlyContinue
    if ($mongoRunning) {
        Write-Green "  MongoDB is already running"
    }
    else {
        Write-Host "  Starting MongoDB..." -ForegroundColor Gray
        Start-Process -FilePath "mongod" -ArgumentList "--dbpath `"$MongoDataPath`" --fork --logpath `"$MongoLogPath`"" -NoNewWindow -Wait -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
    
    # Create collections using mongosh
    Write-Host "  Creating collections..." -ForegroundColor Gray
    $mongoScript = @"
db = db.getSiblingDB('fallen_empire');
db.createCollection('players');
db.createCollection('characters');
db.createCollection('guilds');
db.createCollection('world_rooms');
db.createCollection('quests');
db.createCollection('auctions');
db.createCollection('mail');
db.createCollection('forums');
db.createCollection('shop_purchases');

db.players.createIndex({ 'accountId': 1 });
db.characters.createIndex({ 'accountId': 1 });
db.world_rooms.createIndex({ 'roomId': 1 });
db.auctions.createIndex({ 'sellerId': 1 });

print('MongoDB setup complete');
"@
    
    try {
        Write-Host $mongoScript | mongosh --quiet 2>&1 | Out-Null
        Write-Green "  MongoDB collections created"
    }
    catch {
        Write-Yellow "  Could not create MongoDB collections (mongosh may not be available)"
    }
    Write-Host ""
}

# Setup PostgreSQL
if (-not $SkipPostgreSQL -and $PostgreSQLInstalled) {
    Write-Host "Setting up PostgreSQL..." -ForegroundColor Yellow
    
    $PGDataPath = Join-Path $DataPath "postgresql"
    $PGLogPath = Join-Path $LogsPath "postgresql.log"
    
    # Check if PostgreSQL is running
    $pgRunning = Get-Process postgres -ErrorAction SilentlyContinue
    if ($pgRunning) {
        Write-Green "  PostgreSQL is already running"
    }
    else {
        # Try to start PostgreSQL
        Write-Host "  PostgreSQL may need to be started manually" -ForegroundColor Gray
    }
    
    # Create user and database
    Write-Host "  Creating database and user..." -ForegroundColor Gray
    $createUserSql = "CREATE USER fe_admin WITH PASSWORD 'changeme' SUPERUSER;"
    $createDbSql = "CREATE DATABASE fallen_empire OWNER fe_admin;"
    
    try {
        Write-Host $createUserSql | psql -U postgres -h localhost -c 2>&1 | Out-Null
        Write-Host $createDbSql | psql -U postgres -h localhost -d postgres -c 2>&1 | Out-Null
        Write-Green "  PostgreSQL user and database created"
    }
    catch {
        Write-Yellow "  Could not create PostgreSQL user/database (may already exist or insufficient permissions)"
    }
    
    # Run schema script
    $schemaFile = Join-Path $ProjectRoot "database\postgresql\schema.sql"
    if (Test-Path $schemaFile) {
        Write-Host "  Running schema script..." -ForegroundColor Gray
        try {
            psql -U fe_admin -h localhost -d fallen_empire -f $schemaFile 2>&1 | Out-Null
            Write-Green "  PostgreSQL schema applied"
        }
        catch {
            Write-Yellow "  Could not apply PostgreSQL schema"
        }
    }
    Write-Host ""
}

# Setup Redis
if (-not $SkipRedis -and $RedisInstalled) {
    Write-Host "Setting up Redis..." -ForegroundColor Yellow
    
    # Check if Redis is running
    try {
        $redisPing = redis-cli ping 2>$null
        if ($redisPing -eq "PONG") {
            Write-Green "  Redis is already running"
        }
    }
    catch {
        Write-Host "  Starting Redis..." -ForegroundColor Gray
        Start-Process -FilePath "redis-server" -ArgumentList "--daemonize yes --port 6379" -NoNewWindow -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 1
    }
    
    # Configure Redis
    try {
        redis-cli CONFIG SET maxmemory 256mb 2>$null | Out-Null
        redis-cli CONFIG SET maxmemory-policy allkeys-lru 2>$null | Out-Null
        Write-Green "  Redis configured"
    }
    catch {
        Write-Yellow "  Could not configure Redis"
    }
    Write-Host ""
}

# Setup MySQL (optional)
if (-not $SkipMySQL -and $MySQLInstalled) {
    Write-Host "Setting up MySQL..." -ForegroundColor Yellow
    
    # Check if MySQL is running
    try {
        mysqladmin ping -h localhost 2>$null | Out-Null
        Write-Green "  MySQL is already running"
    }
    catch {
        Write-Host "  MySQL may need to be started manually" -ForegroundColor Gray
    }
    
    # Create database and user
    Write-Host "  Creating database and user..." -ForegroundColor Gray
    $mysqlCmds = @"
CREATE DATABASE IF NOT EXISTS fallen_forum;
CREATE USER IF NOT EXISTS 'fe_forum'@'localhost' IDENTIFIED BY 'changeme';
GRANT ALL PRIVILEGES ON fallen_forum.* TO 'fe_forum'@'localhost';
FLUSH PRIVILEGES;
"@
    
    try {
        Write-Host $mysqlCmds | mysql -u root 2>&1 | Out-Null
        Write-Green "  MySQL user and database created"
    }
    catch {
        Write-Yellow "  Could not create MySQL user/database"
    }
    
    # Run schema script
    $mysqlSchemaFile = Join-Path $ProjectRoot "database\mysql\schema.sql"
    if (Test-Path $mysqlSchemaFile) {
        Write-Host "  Running schema script..." -ForegroundColor Gray
        try {
            mysql -u root fallen_forum < $mysqlSchemaFile 2>&1 | Out-Null
            Write-Green "  MySQL schema applied"
        }
        catch {
            Write-Yellow "  Could not apply MySQL schema"
        }
    }
    Write-Host ""
}

# Summary
Write-Host "=========================================" -ForegroundColor Cyan
Write-Green "Database setup complete!"
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Default configuration:" -ForegroundColor Yellow
Write-Host "  MongoDB: mongodb://localhost:27017"
Write-Host "  PostgreSQL: Host=localhost;Port=5432;Database=fallen_empire"
Write-Host "  Redis: localhost:6379"
Write-Host "  MySQL: Server=localhost;Port=3306;Database=fallen_forum"
Write-Host ""
Write-Host "Update appsettings.json with correct credentials if needed." -ForegroundColor Yellow
