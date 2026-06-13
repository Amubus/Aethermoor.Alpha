#!/bin/bash
# systemd Installation Script for Fallen Empire Servers
# Run as root or with sudo

set -e

echo "=== Fallen Empire - Systemd Service Installation ==="

# Create service user if it doesn't exist
if ! id -u feuser >/dev/null 2>&1; then
    echo "Creating service user 'feuser'..."
    useradd -m -s /bin/bash feuser
fi

# Create directories
echo "Creating directories..."
mkdir -p /var/fallen-empire
mkdir -p /var/log/fallen-empire

# Copy service files
echo "Installing systemd services..."
cp game-server.service /etc/systemd/system/
cp auth-server.service /etc/systemd/system/

# Reload systemd
echo "Reloading systemd..."
systemctl daemon-reload

# Ask which servers to enable
echo ""
echo "Select servers to enable:"
echo "1) Game Server only"
echo "2) Auth Server only"
echo "3) Both servers"
read -p "Choice [1-3]: " choice

case $choice in
    1)
        echo "Enabling game-server..."
        systemctl enable game-server
        echo "Starting game-server..."
        systemctl start game-server
        ;;
    2)
        echo "Enabling auth-server..."
        systemctl enable auth-server
        echo "Starting auth-server..."
        systemctl start auth-server
        ;;
    3)
        echo "Enabling both servers..."
        systemctl enable game-server auth-server
        echo "Starting servers..."
        systemctl start game-server auth-server
        ;;
    *)
        echo "Invalid choice, exiting."
        exit 1
        ;;
esac

echo ""
echo "=== Installation Complete ==="
echo ""
echo "Check status with:"
echo "  systemctl status game-server"
echo "  systemctl status auth-server"
echo ""
echo "View logs with:"
echo "  journalctl -u game-server -f"
echo "  journalctl -u auth-server -f"