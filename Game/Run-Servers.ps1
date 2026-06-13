# Run Script for The Fallen Empire Servers
# Starts all server components for local development

param(
    [switch]$AuthServer,
    [switch]$GameServer,
    [switch]$LobbyServer,
    [switch]$ForumServer,
    [switch]$ShopServer,
    [switch]$All,
    [int]$GamePort = 7000,
    [int]$AuthPort = 7001,
    [int]$ForumPort = 7002,
    [int]$ShopPort = 7003,
    [int]$LobbyPort = 7004
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

# Color codes
function Write-Green { param($Message) Write-Host $Message -ForegroundColor Green }
function Write-Yellow { param($Message) Write-Host $Message -ForegroundColor Yellow }
function Write-Red { param($Message) Write-Host $Message -ForegroundColor Red }
function Write-Cyan { param($Message) Write-Host $Message -ForegroundColor Cyan }

# Default to All if no specific server selected
if (-not $All -and -not $AuthServer -and -not $GameServer -and -not $LobbyServer -and -not $ForumServer -and -not $ShopServer) {
    $All = $true
}

Write-Host ""
Write-Cyan "========================================="
Write-Cyan "The Fallen Empire - Server Runner"
Write-Cyan "========================================="
Write-Host ""

# Function to start a server in a new window
function Start-ServerProcess {
    param(
        [string]$ServerName,
        [string]$ProjectPath,
        [string]$Port,
        [string]$Color = "Cyan"
    }
    
    $fullPath = Join-Path $ProjectRoot $ProjectPath
    if (-not (Test-Path $fullPath)) {
        Write-Red "[$ServerName] Project not found: $fullPath"
        return $false
    }
    
    Write-Host "[$ServerName] Starting on port $Port..." -ForegroundColor Yellow
    
    $startInfo = @{
        FileName = "dotnet"
        Arguments = "run --project `"$fullPath`" --no-build"
        WorkingDirectory = (Split-Path $fullPath)
        PassThru = $true
        WindowStyle = "Normal"
    }
    
    # Use different colors for different servers
    $windowTitle = "[$ServerName] - Port $Port"
    
    # Start the process
    try {
        $process = Start-Process @startInfo -PassThru
        Write-Green "[$ServerName] Started (PID: $($process.Id))"
        return $true
    }
    catch {
        Write-Red "[$ServerName] Failed to start: $_"
        return $false
    }
}

# Track running servers
$servers = @()

# Start Auth Server
if ($All -or $AuthServer) {
    $success = Start-ServerProcess -ServerName "Auth Server" -ProjectPath "server\auth-server\auth-server.csproj" -Port $AuthPort -Color "Green"
    if ($success) { $servers += "AuthServer" }
}

# Start Game Server
if ($All -or $GameServer) {
    $success = Start-ServerProcess -ServerName "Game Server" -ProjectPath "server\game-server\game-server.csproj" -Port $GamePort -Color "Cyan"
    if ($success) { $servers += "GameServer" }
}

# Start Lobby Server
if ($All -or $LobbyServer) {
    $success = Start-ServerProcess -ServerName "Lobby Server" -ProjectPath "server\lobby-server\lobby-server.csproj" -Port $LobbyPort -Color "Magenta"
    if ($success) { $servers += "LobbyServer" }
}

# Start Forum Server
if ($All -or $ForumServer) {
    $success = Start-ServerProcess -ServerName "Forum Server" -ProjectPath "server\forum-server\forum-server.csproj" -Port $ForumPort -Color "Yellow"
    if ($success) { $servers += "ForumServer" }
}

# Start Shop Server
if ($All -or $ShopServer) {
    $success = Start-ServerProcess -ServerName "Shop Server" -ProjectPath "server\shop-server\shop-server.csproj" -Port $ShopPort -Color "Gray"
    if ($success) { $servers += "ShopServer" }
}

Write-Host ""
Write-Cyan "========================================="
Write-Green "Servers started: $($servers -join ', ')"
Write-Cyan "========================================="
Write-Host ""
Write-Host "Press Ctrl+C to stop all servers..." -ForegroundColor Yellow

# Wait for interrupt
try {
    while ($true) {
        Start-Sleep -Seconds 1
    }
}
finally {
    Write-Host ""
    Write-Host "Stopping all servers..." -ForegroundColor Yellow
    Get-Process -Name "dotnet" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like "*FallenEmpire*" -or $_.MainWindowTitle -like "*Server*" } | Stop-Process -Force -ErrorAction SilentlyContinue
    Write-Green "All servers stopped."
}
