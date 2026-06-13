"""
Aethermoor - Server Configuration

Environment-based configuration for shared hosting compatibility.
Supports development, production, and testing environments.
"""

import os
from datetime import timedelta

# Load environment variables from a gitignored .env file if present.
# Real credentials live in backend/.env (copied from backend/.env.example) and
# are NEVER committed. See docs/recovery_plan.md (Phase 0 security triage).
try:
    from dotenv import load_dotenv

    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
except Exception:
    pass


def get_base_url():
    """
    Dynamically determine the base URL based on environment or request context.
    Priority:
    1. SERVER_URL environment variable (explicit configuration)
    2. Auto-detected from request headers (for runtime detection)
    """
    # Explicit configuration takes precedence
    server_url = os.environ.get("SERVER_URL")
    if server_url:
        return server_url.rstrip("/")
    
    # Default fallback
    return None


class Config:
    """Base configuration - all environments inherit from this."""

    # Application
    APP_NAME = "Aethermoor"
    APP_VERSION = "0.1.0"
    SECRET_KEY = os.environ.get("SECRET_KEY", "change-me-in-production")
    DEBUG = False
    TESTING = False
    
    # Base directory for relative paths
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))

    # Dynamic Server URL - for dynamic host detection
    # SERVER_URL: Explicit server URL (auto-detected from request headers if not set)
    # PREFERRED_DOMAIN: Domain name to use for generating absolute URLs
    SERVER_URL = os.environ.get("SERVER_URL", "")
    PREFERRED_DOMAIN = os.environ.get("PREFERRED_DOMAIN", "aethermoor.tech")
    
    # Server Configuration
    SERVER_REGION = os.environ.get("SERVER_REGION", "auto")
    MAINTENANCE_MODE = os.environ.get("MAINTENANCE_MODE", "false").lower() == "true"
    SERVER_MESSAGE = os.environ.get("SERVER_MESSAGE", "Server under maintenance. Please try again later.")

    # Database (MySQL for production with connection pooling)
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        # Placeholder only — no real credentials in source. Set DATABASE_URL in backend/.env (gitignored).
        "mysql+pymysql://localhost:3306/aethermoor?charset=utf8mb4"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_size": 10,
        "max_overflow": 20,
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }

    # File-based world data directory
    WORLD_DATA_DIR = os.environ.get(
        "WORLD_DATA_DIR",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "world_data"),
    )

    # Session
    SESSION_TYPE = "filesystem"
    PERMANENT_SESSION_LIFETIME = timedelta(hours=24)
    SESSION_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"

    # Encryption
    RSA_KEY_SIZE = 2048
    AES_KEY_SIZE = 256
    SESSION_KEY_ROTATION_MINUTES = 10
    KEY_GRACE_PERIOD_SECONDS = 300
    OLD_KEY_RETENTION_HOURS = 24

    # Rate Limiting
    RATE_LIMIT_DEFAULT = "100 per minute"
    RATE_LIMIT_AUTH = "10 per minute"
    RATE_LIMIT_COMBAT = "30 per minute"
    RATE_LIMIT_CHAT = "20 per minute"

    # Anti-Cheat
    MAX_MOVEMENT_SPEED_TILES_PER_SECOND = 8
    MOVEMENT_VALIDATION_TOLERANCE = 2  # extra tiles for lag tolerance
    MAX_ACTION_RATE_PER_SECOND = 10
    TELEPORT_THRESHOLD_TILES = 50

    # Auto-Save
    AUTO_SAVE_INTERVAL_SECONDS = 60
    POSITION_SYNC_INTERVAL_MS = 200

    # Item System
    ITEM_UUID_LENGTH = 36
    MAX_INVENTORY_SLOTS = 132
    DEFAULT_INVENTORY_SLOTS = 60
    DEFAULT_STASH_TABS = 1
    MAX_STASH_TABS = 11
    SLOTS_PER_TAB = 60
    MAX_EXCHANGE_SLOTS = 20
    MAX_EXCHANGE_SLOTS_PREMIUM = 100

    # Character
    MAX_CHARACTERS_PER_ACCOUNT = 4
    MAX_CHARACTERS_PREMIUM = 8
    LEVEL_CAP = 100
    XP_BASE = 100
    XP_EXPONENT = 1.8
    DEATH_XP_LOSS_PERCENT = 0.10

    # Minion
    MINION_XP_MULTIPLIER = 0.6
    MAX_ACTIVE_MINIONS_SOFT_CAP = 50
    MAX_MINION_CARRY_TOTAL = 100
    MINION_RECOVERY_RETENTION_DAYS = 365

    # Loot
    LOOT_OWNERSHIP_SECONDS = 30
    LOOT_DESPAWN_SECONDS = 300
    LOOT_BEAM_THRESHOLD_VALUE = 500

    # Chat
    CHAT_MESSAGE_MAX_LENGTH = 256
    CHAT_LOCAL_RADIUS_TILES = 50
    CHAT_HISTORY_LIMIT = 100
    CHAT_MUTE_DEFAULT_HOURS = 24

    # Mail
    MAIL_MAX_INBOX = 50
    MAIL_MAX_ATTACHMENTS = 5
    MAIL_EXPIRY_DAYS = 30

    # Friends
    MAX_FRIENDS = 100

    # Guild
    GUILD_MIN_MEMBERS = 3
    GUILD_MAX_MEMBERS = 50

    # Proficiency
    MAX_PROFICIENCY_LEVEL = 100
    PROFICIENCY_TYPES = [
        "herbalism",
        "mining",
        "blacksmithing",
        "enchanting",
        "cooking",
        "fishing",
        "alchemy",
        "jewelcrafting",
    ]

    # Reputation
    REPUTATION_TIERS = {
        "hated": 0,
        "hostile": 1000,
        "neutral": 3000,
        "friendly": 6000,
        "honored": 10000,
        "revered": 15000,
        "exalted": 20000,
    }

    # Bug Reports
    REPORT_MAX_SCREENSHOT_SIZE_MB = 10
    REPORT_MAX_ATTACHMENTS = 3

    # Logging
    LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO")
    LOG_DIR = os.environ.get(
        "LOG_DIR",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "logs"),
    )
    LOG_RETENTION_DAYS = 90
    LOG_MAX_FILE_SIZE_MB = 50

    # Server
    SERVER_REGION = os.environ.get("SERVER_REGION", "auto")
    MAINTENANCE_MODE = False
    SERVER_MESSAGE = ""

    # Drop Rates (configurable by admin)
    DROP_RATE_MULTIPLIER = 1.0
    XP_MULTIPLIER = 1.0
    CURRENCY_MULTIPLIER = 1.0

    # World Events
    EVENT_BLOOD_MOON_INTERVAL_HOURS = 48
    EVENT_BLOOD_MOON_DURATION_HOURS = 2
    EVENT_HARVEST_INTERVAL_HOURS = 72
    EVENT_HARVEST_DURATION_HOURS = 4


class DevelopmentConfig(Config):
    """Development environment settings."""

    DEBUG = True
    SESSION_COOKIE_SECURE = False
    LOG_LEVEL = "DEBUG"
    SECRET_KEY = "dev-secret-key-do-not-use-in-production"
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        # Placeholder only — no real credentials in source. Set DATABASE_URL in backend/.env (gitignored).
        "mysql+pymysql://localhost:3306/aethermoor?charset=utf8mb4"
    )
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_size": 5,
        "max_overflow": 10,
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }


class ProductionConfig(Config):
    """Production environment settings."""

    DEBUG = False
    SESSION_COOKIE_SECURE = True
    LOG_LEVEL = "WARNING"
    SECRET_KEY = os.environ.get("SECRET_KEY")  # Must be set in production
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        # Placeholder only — no real credentials in source. Set DATABASE_URL in backend/.env (gitignored).
        "mysql+pymysql://localhost:3306/aethermoor?charset=utf8mb4"
    )
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_size": 10,
        "max_overflow": 20,
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }


class TestingConfig(Config):
    """Testing environment settings."""

    TESTING = True
    DEBUG = True
    SESSION_COOKIE_SECURE = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    LOG_LEVEL = "DEBUG"


# Configuration map
config_map = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
    "default": DevelopmentConfig,
}


def get_config(env=None):
    """Get configuration class based on environment."""
    if env is None:
        env = os.environ.get("FLASK_ENV", "development")
    return config_map.get(env, config_map["default"])
