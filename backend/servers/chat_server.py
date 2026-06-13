"""
Aethermoor - Chat Server

Flask app for chat, mail, friends, and announcements.
This server handles all social communication features.
"""

import os
import sys
import logging
from datetime import datetime, timezone

from flask import Flask, request, g
from flask_cors import CORS

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_config
from database import init_db
from utils.logging import setup_logging, RequestLogger
from utils.error_handler import register_error_handlers, MaintenanceError
from engine.encryption import initialize_encryption


def create_chat_server(config_name=None):
    """
    Create and configure the chat server Flask application.
    
    The chat server handles:
    - Chat messaging (local, global, trade, guild, whisper)
    - Mail system
    - Friend management
    - Announcements
    """
    config = get_config(config_name)
    app = Flask(__name__)
    app.config.from_object(config)

    # CORS setup
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Initialize logging
    loggers = setup_logging(app, service_name="chat_server")
    request_logger = RequestLogger("chat_server.request")

    # Initialize database
    init_db(app)

    # Initialize encryption
    initialize_encryption()

    # Register error handlers
    register_error_handlers(app)

    # Register blueprints
    from routes.chat import chat_bp
    from routes.mail import mail_bp
    from routes.friends import friends_bp

    app.register_blueprint(chat_bp)
    app.register_blueprint(mail_bp)
    app.register_blueprint(friends_bp)

    # Before request hooks
    @app.before_request
    def before_request():
        if config.MAINTENANCE_MODE and not request.path.startswith("/api/admin"):
            from utils.error_handler import MaintenanceError
            raise MaintenanceError("Server is under maintenance.")
        g.request_start = datetime.now(timezone.utc)
        request_logger.log_request_start(request)

    @app.after_request
    def after_request(response):
        if hasattr(g, "request_start"):
            duration = (datetime.now(timezone.utc) - g.request_start).total_seconds() * 1000
            request_logger.log_request_end(request, response, duration)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    @app.route("/health")
    def health():
        return {"status": "ok", "server": "chat_server", "timestamp": datetime.now(timezone.utc).isoformat()}

    return app


if __name__ == "__main__":
    app = create_chat_server()
    app.run(host="0.0.0.0", port=5003, debug=True)
