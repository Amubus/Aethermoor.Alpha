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
from database import init_db, db
from utils.error_handler import register_error_handlers, MaintenanceError

from models.user import User
from models.character import Character
from models.inventory import Inventory, Equipment, StashTab
from models.item import Item, ItemTemplate
from models.world import ZoneConfig, CharacterExploration, CharacterWaypoint
from models.guild import Guild, GuildMember
from models.skill import SkillGem, PassiveTreeNode, CharacterSkillGem, CharacterPassiveAllocation
from models.gathering import GatheringNode, Proficiency
from models.pet import Pet
from models.housing import Housing
from models.mail import Mail
from models.chat import ChatMessage
from models.friends import Friend
from models.trades import Trade
from models.codex import CodexEntry
from models.fishing import FishingSpot, FishCatch, CookingRecipe
from models.monster import MonsterTemplate, MonsterSpawn
from models.vendor import Vendor
from models.quest import Quest, CharacterQuest
from models.reputation import Faction, CharacterReputation
from models.respawn import RespawnTracker
from models.transactions import TransactionLog
from models.story import StoryProgress, Cutscene
from models.challenge import Challenge, ChallengeProgress
from models.exchange import ExchangeListing
from models.media import MediaUpload, MediaShareToken
from models.admin import AdminSettings, AdminAuditLog, BugReport
from models.recipe import Recipe

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_DIR = os.path.join(BASE_DIR, "data")
CONFIG_FILE = os.path.join(CONFIG_DIR, "configured.json")


def is_server_configured():
    return os.path.exists(CONFIG_FILE)


def get_cors_origins():
    return "*"


def create_app(config_name=None):
    app = Flask(__name__)
    config = get_config()
    app.config.from_object(config)
    
    CORS(app, origins=get_cors_origins())
    
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    PROJECT_ROOT = os.path.dirname(BASE_DIR)
    WEBSITE_DIR = os.path.join(PROJECT_ROOT, "website")
    ADMIN_DIR = os.path.join(PROJECT_ROOT, "admin")
    
    register_error_handlers(app)
    
    db.init_app(app)
    
    @app.route("/")
    def index():
        if is_server_configured():
            return send_from_directory(WEBSITE_DIR, "index.html")
        return send_from_directory(ADMIN_DIR, "setup.html")
    
    @app.route("/css/<path:filename>")
    def serve_css(filename):
        return send_from_directory(WEBSITE_DIR, f"css/{filename}", mimetype="text/css")
    
    @app.route("/js/<path:filename>")
    def serve_js(filename):
        return send_from_directory(WEBSITE_DIR, f"js/{filename}", mimetype="application/javascript")
    
    @app.route("/images/<path:filename>")
    def serve_images(filename):
        return send_from_directory(WEBSITE_DIR, f"images/{filename}")
    
    @app.route("/download.html")
    def serve_download():
        return send_from_directory(WEBSITE_DIR, "download.html")
    
    @app.route("/login.html")
    def serve_login():
        return send_from_directory(WEBSITE_DIR, "login.html")
    
    @app.route("/register.html")
    def serve_register():
        return send_from_directory(WEBSITE_DIR, "register.html")
    
    @app.route("/shop.html")
    def serve_shop():
        return send_from_directory(WEBSITE_DIR, "shop.html")
    
    @app.route("/account/<path:filename>")
    def serve_account(filename):
        return send_from_directory(WEBSITE_DIR, f"account/{filename}")
    
    @app.route("/forum/<path:filename>")
    def serve_forum(filename):
        return send_from_directory(WEBSITE_DIR, f"forum/{filename}")
    
    @app.route("/support/<path:filename>")
    def serve_support(filename):
        return send_from_directory(WEBSITE_DIR, f"support/{filename}")
    
    @app.route("/setup/")
    def setup_redirect():
        return redirect("/setup/index.php")
    
    @app.route("/admin/")
    def admin_index():
        return send_from_directory(ADMIN_DIR, "login.html")
    
    @app.route("/admin/<path:filename>")
    def admin_static(filename):
        return send_from_directory(ADMIN_DIR, filename)
    
    blueprint_configs = [
        ("", "setup_bp", "routes.setup", False),  # routes have /setup/ prefix
        ("", "auth_bp", "routes.auth", False),  # routes have /api/auth/ prefix
        ("", "admin_bp", "routes.admin", False),  # routes have /api/admin/ prefix
        ("", "account_bp", "routes.account", False),  # routes have /api/account/ prefix
        ("", "character_bp", "routes.character", False),  # routes have /api/character/ prefix
        ("", "combat_bp", "routes.combat", False),  # routes have /api/combat/ prefix
        ("", "skills_bp", "routes.skills", False),  # routes have /api/skills/ prefix
        ("", "inventory_bp", "routes.inventory", False),  # routes have /api/inventory/ prefix
        ("", "items_bp", "routes.items", False),  # routes have /api/items/ prefix
        ("", "world_bp", "routes.world", False),  # routes have /api/world/ prefix
        ("", "chat_bp", "routes.chat", False),  # routes have /api/chat/ prefix
        ("", "mail_bp", "routes.mail", False),  # routes have /api/mail/ prefix
        ("", "guild_bp", "routes.guild", False),  # routes have /api/guild/ prefix
        ("", "trade_bp", "routes.trade", False),  # routes have /api/trade/ prefix
        ("", "friends_bp", "routes.friends", False),  # routes have /api/friends/ prefix
        ("", "quests_bp", "routes.quests", False),  # routes have /api/quests/ prefix
        ("", "codex_bp", "routes.codex", False),  # routes have /api/codex/ prefix
        ("", "media_bp", "routes.media", False),  # routes have /api/media/ prefix
        ("", "compiler_bp", "routes.compiler", False),  # has url_prefix in constructor
        ("", "dev_bp", "routes.dev", False),  # has url_prefix in constructor
        ("", "death_bp", "routes.death", False),  # routes have /api/game/ prefix
        ("", "vendors_bp", "routes.vendors", False),  # routes have /api/vendors/ prefix
        ("", "gathering_bp", "routes.gathering", False),  # routes have /api/gathering/ prefix
        ("", "fishing_bp", "routes.fishing", False),  # routes have /api/fishing/ prefix
        ("", "cooking_bp", "routes.cooking", False),  # routes have /api/cooking/ prefix
        ("", "housing_bp", "routes.housing", False),  # routes have /api/housing/ prefix
        ("", "pet_bp", "routes.pet", False),  # routes have /api/pet/ prefix
        ("", "minions_bp", "routes.minions", False),  # routes have /api/minions/ prefix
        ("", "rift_bp", "routes.rift", False),  # routes have /api/rift/ prefix
        ("", "story_bp", "routes.story", False),  # routes have /api/story/ prefix
        ("", "challenge_bp", "routes.challenge", False),  # routes have /api/challenge/ prefix
        ("", "filter_bp", "routes.filter", False),  # routes have /api/filter/ prefix
        ("", "navigation_bp", "routes.navigation", False),  # routes have /api/navigation/ prefix
    ]
    
    registered_blueprints = {}

    # SECURITY (Phase 0.5): dangerous dev/cheat surfaces are NEVER registered in
    # production. They expose cheat actions (grant gold/xp, spawn, teleport,
    # /test-login auth bypass) and a client build/download endpoint. They load
    # only when APP_ENV=development is explicitly set. See docs/security_remediation.md.
    DEV_ONLY_BLUEPRINTS = {"dev_bp", "compiler_bp"}
    app_env = os.environ.get("APP_ENV", "production").strip().lower()
    dev_mode = app_env in ("development", "dev", "local")

    for url_prefix, bp_name, module_path, use_prefix in blueprint_configs:
        if bp_name in DEV_ONLY_BLUEPRINTS and not dev_mode:
            import logging
            logging.getLogger(__name__).warning(
                f"SECURITY: blueprint '{bp_name}' ({module_path}) disabled "
                f"(APP_ENV={app_env!r}; set APP_ENV=development to enable)."
            )
            continue
        try:
            module = __import__(module_path, fromlist=[bp_name])
            bp = getattr(module, bp_name)
            if use_prefix and url_prefix:
                app.register_blueprint(bp, url_prefix=f"/{url_prefix}")
            else:
                app.register_blueprint(bp)
            registered_blueprints[bp_name] = True
        except Exception as e:
            import logging
            logging.getLogger(__name__).warning(f"Failed to load {module_path}.{bp_name}: {e}")
    
    return app


if __name__ == "__main__":
    app = create_app()
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port)