"""
Aethermoor - Setup Routes

Handles initial server configuration:
- Database setup
- Admin account creation
- Website account creation
- Configuration completion
"""

import os
import json
from flask import Blueprint, request, jsonify, send_file, render_template_string
from werkzeug.security import generate_password_hash
from utils.security import require_auth
from utils.error_handler import ValidationError, NotFoundError
from utils.url_utils import get_base_url, get_admin_url, get_website_url, build_url

setup_bp = Blueprint("setup", __name__)

# Path to configuration marker file
CONFIG_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
CONFIG_FILE = os.path.join(CONFIG_DIR, "configured.json")


def is_configured():
    """Check if the server has been configured."""
    if not os.path.exists(CONFIG_DIR):
        os.makedirs(CONFIG_DIR, exist_ok=True)
    return os.path.exists(CONFIG_FILE)


def mark_configured(config_data):
    """Mark the server as configured."""
    os.makedirs(CONFIG_DIR, exist_ok=True)
    with open(CONFIG_FILE, 'w') as f:
        json.dump(config_data, f, indent=2)


def get_setup_config():
    """Get the current setup configuration."""
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, 'r') as f:
            return json.load(f)
    return {}


@setup_bp.route("/status")
def setup_status():
    """Get the current setup status."""
    configured = is_configured()
    config = get_setup_config() if configured else {}
    
    base_url = get_base_url()
    
    return jsonify({
        "success": True,
        "configured": configured,
        "step": config.get("current_step", "not_started") if configured else "not_started",
        "admin_url": f"{base_url}/admin",
        "website_url": f"{base_url}/",
        "game_url": f"{base_url}/game",
        "server_url": base_url,
    })


@setup_bp.route("/admin", methods=["POST"])
def setup_admin():
    """Create the admin account and finalize setup."""
    if is_configured():
        return jsonify({
            "success": False,
            "error": "Server is already configured"
        }), 400
    
    data = request.get_json()
    if not data:
        data = request.form.to_dict()
    
    # Validate required fields
    required = ["admin_username", "admin_email", "admin_password", "admin_password_confirm"]
    for field in required:
        if not data.get(field):
            return jsonify({
                "success": False,
                "error": f"{field} is required"
            }), 400
    
    if data["admin_password"] != data["admin_password_confirm"]:
        return jsonify({
            "success": False,
            "error": "Passwords do not match"
        }), 400
    
    if len(data["admin_password"]) < 8:
        return jsonify({
            "success": False,
            "error": "Password must be at least 8 characters"
        }), 400
    
    try:
        from database import db
        from models.user import User
        from config import Config
        
        # Create the main admin user with full admin privileges
        admin_user = User(
            username=data["admin_username"],
            email=data["admin_email"],
            password_hash=generate_password_hash(data["admin_password"]),
            is_verified=True,
            is_premium=True,
            is_admin=True,
            admin_level=2
        )
        db.session.add(admin_user)
        db.session.flush()
        
        # Apply server configuration
        server_name = data.get("server_name", "Aethermoor")
        server_region = data.get("server_region", "auto")
        maintenance_mode = data.get("maintenance_mode", True)
        
        Config.APP_NAME = server_name
        Config.SERVER_REGION = server_region
        Config.MAINTENANCE_MODE = maintenance_mode
        
        # Save environment variables for persistence
        import os
        os.environ["APP_NAME"] = server_name
        os.environ["SERVER_REGION"] = server_region
        os.environ["MAINTENANCE_MODE"] = str(maintenance_mode)
        
        # Mark configuration as complete
        base_url = get_base_url()
        mark_configured({
            "configured": True,
            "setup_completed": True,
            "server_name": server_name,
            "server_region": server_region,
            "maintenance_mode": maintenance_mode,
            "admin_user_id": admin_user.id,
            "admin_url": f"{base_url}/admin",
            "website_url": f"{base_url}/",
            "game_url": f"{base_url}/game",
            "setup_date": str(db.session.execute(db.text("SELECT datetime('now')")).fetchone()[0])
        })
        
        return jsonify({
            "success": True,
            "message": "Server configured successfully. You can now log into the admin panel.",
            "admin_url": f"{base_url}/admin",
            "website_url": f"{base_url}/",
            "game_url": f"{base_url}/game",
            "server_url": base_url,
        })
        
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


@setup_bp.route("/website-account", methods=["POST"])
def setup_website_account():
    """Create a website player account during setup."""
    data = request.get_json()
    if not data:
        data = request.form.to_dict()
    
    required = ["username", "email", "password", "password_confirm"]
    for field in required:
        if not data.get(field):
            return jsonify({
                "success": False,
                "error": f"{field} is required"
            }), 400
    
    if data["password"] != data["password_confirm"]:
        return jsonify({
            "success": False,
            "error": "Passwords do not match"
        }), 400
    
    if len(data["password"]) < 8:
        return jsonify({
            "success": False,
            "error": "Password must be at least 8 characters"
        }), 400
    
    # Validate username
    username = data["username"]
    if len(username) < 3 or len(username) > 20:
        return jsonify({
            "success": False,
            "error": "Username must be between 3 and 20 characters"
        }), 400
    
    if not username.replace("_", "").replace("-", "").isalnum():
        return jsonify({
            "success": False,
            "error": "Username can only contain letters, numbers, underscores, and hyphens"
        }), 400
    
    try:
        from database import db
        from models.user import User
        
        # Check if username or email already exists
        existing = db.session.query(User).filter(
            (User.username == username) | (User.email == data["email"])
        ).first()
        
        if existing:
            return jsonify({
                "success": False,
                "error": "Username or email already exists"
            }), 400
        
        # Create the user account
        user = User(
            username=username,
            email=data["email"],
            password_hash=generate_password_hash(data["password"]),
            is_verified=False,
            is_premium=False
        )
        db.session.add(user)
        db.session.flush()
        
        return jsonify({
            "success": True,
            "message": "Account created successfully. Please check your email to verify your account.",
            "user_id": user.id
        })
        
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


@setup_bp.route("/seed-database", methods=["POST"])
def seed_database():
    """Seed the database with initial data.
    
    This can be called BEFORE the server is fully configured.
    It creates all the necessary tables and loads initial game data.
    """
    try:
        # Import seed function
        import sys
        sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
        
        # Import and run seeders
        from database_seed import seed_all
        seed_all(force=False)
        
        return jsonify({
            "success": True,
            "message": "Database seeded successfully",
            "zones_loaded": True,
            "items_loaded": True,
            "skills_loaded": True,
            "monsters_loaded": True,
            "quests_loaded": True
        })
        
    except Exception as e:
        import traceback
        return jsonify({
            "success": False,
            "error": str(e),
            "trace": traceback.format_exc()
        }), 500
