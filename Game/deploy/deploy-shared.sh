#!/bin/bash
# Fallen Empire - Shared Hosting Deployment Script
# Run this on your Linux server (VPS or Shared Hosting with SSH)

set -e

echo "=========================================="
echo "  Fallen Empire - Shared Hosting Deploy"
echo "=========================================="

# Configuration
SERVER_NAME="Fallen Empire"
SERVER_PORT=${PORT:-8080}
INSTALL_DIR="$HOME/fallen-empire"
JWT_SECRET=${JWT_SECRET:-$(openssl rand -base64 32)}

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# Check .NET is installed
check_dotnet() {
    if ! command -v dotnet &> /dev/null; then
        log_info "Installing .NET SDK..."
        
        # Check if dotnet-install.sh exists, if not download it
        if [ ! -f "$HOME/dotnet-install.sh" ]; then
            curl -sSL https://dot.net/v1/dotnet-install.sh -o "$HOME/dotnet-install.sh"
            chmod +x "$HOME/dotnet-install.sh"
        fi
        
        "$HOME/dotnet-install.sh" --channel 10.0 --install-dir "$HOME/.dotnet"
        export PATH="$PATH:$HOME/.dotnet"
        
        log_info ".NET installed"
    fi
    
    log_info "Dotnet version: $(dotnet --version)"
}

# Create directories
create_dirs() {
    log_info "Creating directories..."
    mkdir -p "$INSTALL_DIR/publish"
    mkdir -p "$INSTALL_DIR/logs"
    mkdir -p "$INSTALL_DIR/data"
}

# Build the server
build_server() {
    log_info "Building All-In-One Server..."
    
    cd "$INSTALL_DIR/server/all-in-one"
    dotnet publish -c Release -o "$INSTALL_DIR/publish" --nologo -v q
    
    log_info "Build complete"
}

# Create environment file
create_env() {
    log_info "Creating configuration..."
    
    cat > "$INSTALL_DIR/.env" << EOF
JWT_SECRET=$JWT_SECRET
JWT_ISSUER=FallenEmpire
JWT_AUDIENCE=FallenEmpireClients
PORT=$SERVER_PORT
SERVER_NAME=$SERVER_NAME
EOF
    
    log_info "Configuration created at $INSTALL_DIR/.env"
}

# Create start script
create_start_script() {
    log_info "Creating start script..."
    
    cat > "$INSTALL_DIR/start.sh" << 'SCRIPT'
#!/bin/bash
cd "$(dirname "$0")"

# Load environment
if [ -f .env ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

# Start server
echo "Starting Fallen Empire Server on port ${PORT:-8080}..."
dotnet publish/FallenEmpire-AllInOne.dll --urls=http://0.0.0.0:${PORT:-8080}
SCRIPT
    
    chmod +x "$INSTALL_DIR/start.sh"
    log_info "Start script created"
}

# Create stop script
create_stop_script() {
    cat > "$INSTALL_DIR/stop.sh" << 'SCRIPT'
#!/bin/bash
echo "Stopping Fallen Empire Server..."
pkill -f "FallenEmpire-AllInOne" || true
echo "Server stopped"
SCRIPT
    chmod +x "$INSTALL_DIR/stop.sh"
}

# Main deployment
main() {
    check_dotnet
    create_dirs
    build_server
    create_env
    create_start_script
    create_stop_script
    
    echo ""
    echo "=========================================="
    echo -e "${GREEN}Deployment Complete!${NC}"
    echo "=========================================="
    echo ""
    echo "To start the server:"
    echo "  cd $INSTALL_DIR"
    echo "  ./start.sh"
    echo ""
    echo "To stop the server:"
    echo "  ./stop.sh"
    echo ""
    echo "Server will be available at:"
    echo "  http://your-domain:$SERVER_PORT"
    echo ""
    echo "API Endpoints:"
    echo "  GET  /health          - Health check"
    echo "  POST /api/auth/register - Register"
    echo "  POST /api/auth/login    - Login"
    echo "  POST /api/game/join     - Join game"
    echo "  GET  /api/game/players  - List players"
    echo ""
}

main "$@"