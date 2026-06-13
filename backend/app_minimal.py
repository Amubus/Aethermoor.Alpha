"""
Aethermoor - Main Application Factory
"""

import os
import sys
from datetime import datetime, timezone
from flask import Flask, request, g, jsonify, send_from_directory, redirect
from flask_cors import CORS

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import get_config
from database import init_db
from utils.error_handler import register_error_handlers, MaintenanceError

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_DIR = os.path.join(BASE_DIR, "data")
CONFIG_FILE = os.path.join(CONFIG_DIR, "configured.json")


def is_server_configured():
    return os.path.exists(CONFIG_FILE)


def create_app(config_name=None):
    app = Flask(__name__)
    config = get_config()
    
    CORS(app, origins=get_cors_origins() if 'get_cors_origins' in dir() else '*')
    
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    PROJECT_ROOT = os.path.dirname(BASE_DIR)
    WEBSITE_DIR = os.path.join(PROJECT_ROOT, "website")
    ADMIN_DIR = os.path.join(PROJECT_ROOT, "admin")
    
    @app.route("/")
    def index():
        return f"Flask Running! Configured: {is_server_configured()}"
    
    @app.route("/api/ping")
    def ping():
        return jsonify({"status": "ok"})
    
    return app


if __name__ == "__main__":
    app = create_app()
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port)
