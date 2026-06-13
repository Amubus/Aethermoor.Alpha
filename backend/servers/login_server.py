"""
Aethermoor - Login Server

Flask app for authentication, account management, and session handling.
This server handles all user-facing authentication operations.
"""

import os
import sys
import logging
from datetime import datetime, timezone

from flask import Flask, request, g
from flask_cors import CORS

# Add backend to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_config
from database import init_db
from utils.logging import setup_logging, RequestLogger
from utils.error_handler import register_error_handlers, MaintenanceError
from engine.encryption import initialize_encryption


def create_login_server(config_name=None):
    """
    Create and configure the login server Flask application.
    
    The login server handles:
    - User registration and authentication
    - Session management
    - Password reset and account recovery
    - 2FA management
    - Account settings
    """
    config = get_config(config_name)
    app = Flask(__name__)

    # Apply configuration
    app.config.from_object(config)

    # CORS setup
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Initialize logging
    loggers = setup_logging(app, service_name="login_server")
    request_logger = RequestLogger("login_server.request")

    # Initialize database
    init_db(app)

    # Initialize encryption
    initialize_encryption()

    # Register error handlers
    register_error_handlers(app)

    # Register blueprints
    from routes.auth import auth_bp
    from routes.account import account_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(account_bp)

    # Before request hooks
    @app.before_request
    def before_request():
        """Check maintenance mode and log request start."""
        if config.MAINTENANCE_MODE and not request.path.startswith("/api/admin"):
            raise MaintenanceError("Server is under maintenance. Please try again later.")

        g.request_start = datetime.now(timezone.utc)
        request_logger.log_request_start(request)

    @app.after_request
    def after_request(response):
        """Log request completion and add security headers."""
        if hasattr(g, "request_start"):
            duration = (datetime.now(timezone.utc) - g.request_start).total_seconds() * 1000
            request_logger.log_request_end(request, response, duration)

        # Security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        return response

    # Health check endpoint
    @app.route("/health")
    def health():
        return {"status": "ok", "server": "login_server", "timestamp": datetime.now(timezone.utc).isoformat()}

    return app


if __name__ == "__main__":
    app = create_login_server()
    app.run(host="0.0.0.0", port=5001, debug=True)
