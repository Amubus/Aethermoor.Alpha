# Build Script for The Fallen Empire
# Builds all client and server projects

param(
    [ValidateSet("Debug", "Release")]
    [string]$Configuration = "Debug",
    [switch]$SkipClient,
    [switch]$SkipServers,
    [switch]$NoRestore
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

# Color codes
function Write-Green { param($Message) Write-Host $Message -ForegroundColor Green }
function Write-Yellow { param($Message) Write-Host $Message -ForegroundColor Yellow }
function Write-Red { param($Message) Write-Host $Message -ForegroundColor Red }
function Write-Cyan { param($Message) Write-Host $Message -ForegroundColor Cyan }

Write-Host ""
Write-Cyan "========================================="
Write-Cyan "The Fallen Empire - Build Script"
Write-Cyan "========================================="
Write-Host ""
Write-Host "Configuration: $Configuration" -ForegroundColor Yellow
Write-Host ""

# Check .NET SDK
Write-Host "Checking prerequisites..." -ForegroundColor Yellow
$dotnetVersion = dotnet --version 2>$null
if ($dotnetVersion) {
    Write-Green "  [.NET SDK] Version $dotnetVersion"
}
else {
    Write-Red "  [.NET SDK] Not found - install from https://dotnet.microsoft.com/download"
    exit 1
}

# Restore packages if requested
if (-not $NoRestore) {
    Write-Host ""
    Write-Host "Restoring NuGet packages..." -ForegroundColor Yellow
    
    $slnFile = Join-Path $ProjectRoot "FallenEmpire.sln"
    dotnet restore $slnFile --verbosity minimal
    if ($LASTEXITCODE -ne 0) {
        Write-Red "Restore failed!"
        exit 1
    }
    Write-Green "  Restore complete"
}

Write-Host ""

# Build servers
if (-not $SkipServers) {
    Write-Cyan "Building Servers..." -ForegroundColor Cyan
    
    $ServerProjects = @(
        "server\shared\shared.csproj",
        "server\auth-server\auth-server.csproj",
        "server\game-server\game-server.csproj",
        "server\lobby-server\lobby-server.csproj",
        "server\forum-server\forum-server.csproj",
        "server\shop-server\shop-server.csproj"
    )
    
    foreach ($project in $ServerProjects) {
        $projectPath = Join-Path $ProjectRoot $project
        $projectName = Split-Path -Parent $project | Split-Path -Leaf
        Write-Host "  Building $projectName..." -ForegroundColor Gray -NoNewline
        
        dotnet build $projectPath -c $Configuration --no-restore -verbosity:minimal 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Green " [OK]"
        }
        else {
            Write-Red " [FAIL]"
        }
    }
    Write-Host ""
}

# Build client
if (-not $SkipClient) {
    Write-Cyan "Building Client..." -ForegroundColor Cyan
    
    $clientProject = Join-Path $ProjectRoot "client\client.csproj"
    Write-Host "  Building FallenEmpire client..." -ForegroundColor Gray -NoNewline
    
    dotnet build $clientProject -c $Configuration --no-restore -verbosity:minimal 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Green " [OK]"
        
        $outputPath = Join-Path $ProjectRoot "client\bin\$Configuration\net10.0-windows\win-x64"
        if (Test-Path $outputPath) {
            $exePath = Join-Path $outputPath "FallenEmpire.exe"
            if (Test-Path $exePath) {
                Write-Host ""
                Write-Green "  Client executable: $exePath"
            }
        }
    }
    else {
        Write-Red " [FAIL]"
    }
    Write-Host ""
}

# Build complete solution
Write-Cyan "Building Solution..." -ForegroundColor Cyan
$slnFile = Join-Path $ProjectRoot "FallenEmpire.sln"
Write-Host "  Building FallenEmpire.sln..." -ForegroundColor Gray -NoNewline

dotnet build $slnFile -c $Configuration --no-restore -verbosity:minimal 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) {
    Write-Green " [OK]"
}
else {
    Write-Red " [FAIL]"
}
Write-Host ""

# Summary
Write-Host "=========================================" -ForegroundColor Cyan
$failed = $false
if (-not $SkipServers) {
    foreach ($project in $ServerProjects) {
        $projectPath = Join-Path $ProjectRoot $project
        dotnet build $projectPath -c $Configuration --no-restore -verbosity:quiet 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) { $failed = $true }
    }
}
if (-not $SkipClient) {
    $clientProject = Join-Path $ProjectRoot "client\client.csproj"
    dotnet build $clientProject -c $Configuration --no-restore -verbosity:quiet 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { $failed = $true }
}

if ($failed) {
    Write-Red "Build completed with errors"
    exit 1
}
else {
    Write-Green "Build completed successfully!"
}
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "To run the game server:" -ForegroundColor Yellow
Write-Host "  dotnet run --project server\game-server"
Write-Host ""
Write-Host "To run the auth server:" -ForegroundColor Yellow
Write-Host "  dotnet run --project server\auth-server"
Write-Host ""
