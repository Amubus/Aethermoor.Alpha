#!/usr/bin/env python3
"""
Aethermoor - Flask Installation Script
Upload this to your backend directory and run from hosting panel
"""

import subprocess
import sys

def install_packages():
    packages = [
        "Flask==3.1.0",
        "Flask-CORS==5.0.0",
        "Flask-Session==0.6.0",
        "Flask-SocketIO==5.4.1",
        "gevent==25.9.1",
        "gevent-websocket==0.10.1",
        "SQLAlchemy==2.0.36",
        "bcrypt==4.2.1",
        "PyJWT==2.10.1",
        "cryptography==44.0.0",
        "python-dotenv==1.0.1",
        "Werkzeug==3.1.3",
        "python-json-logger==2.0.7",
        "gunicorn==25.3.0",
    ]
    
    print("Installing Flask and dependencies...")
    print(f"Python version: {sys.version}")
    
    for package in packages:
        print(f"Installing {package}...")
        try:
            subprocess.check_call([sys.executable, "-m", "pip", "install", package])
        except subprocess.CalledProcessError as e:
            print(f"Failed to install {package}: {e}")
    
    print("\nInstallation complete!")
    print("Now run app.py to start the server.")

if __name__ == "__main__":
    install_packages()
