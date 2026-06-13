#!/bin/bash
# Aethermoor - Flask Installation Script
# Upload this to your backend directory and run from hosting panel

echo "Installing Flask and dependencies..."
echo "Python version: $(python --version)"

pip install Flask==3.1.0 Flask-CORS==5.0.0 Flask-Session==0.6.0 Flask-SocketIO==5.4.1 gevent==25.9.1 gevent-websocket==0.10.1 SQLAlchemy==2.0.36 bcrypt==4.2.1 PyJWT==2.10.1 cryptography==44.0.0 python-dotenv==1.0.1 Werkzeug==3.1.3 python-json-logger==2.0.7 gunicorn==25.3.0

echo "Installation complete!"
echo "Now run app.py to start the server."
