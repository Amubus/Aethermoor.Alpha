"""
Aethermoor - Admin Routes

Dashboard, user management, character inspection, item management,
bug reports, spawn/loot configuration, minion recovery, server settings.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, require_admin, rate_limit
from utils.error_handler import ValidationError, NotFoundError, AuthorizationError
from utils.helpers import verify_password, hash_password

admin_bp = Blueprint("admin", __name__)


DEFAULT_ZONES = [
    {"zone_id": "coastal_village", "zone_name": "Coastal Village", "description": "A peaceful starting area by the sea", "level_min": 1, "level_max": 5, "is_safe_zone": True, "is_tutorial": False, "theme": "ocean", "music_track": "ambient_sea"},
    {"zone_id": "tutorial", "zone_name": "Training Grounds", "description": "Learn the basics of combat", "level_min": 1, "level_max": 3, "is_safe_zone": True, "is_tutorial": True, "theme": "stone", "music_track": "ambient_training"},
    {"zone_id": "darkwood", "zone_name": "Darkwood Forest", "description": "A mysterious forest filled with danger", "level_min": 5, "level_max": 15, "is_safe_zone": False, "is_tutorial": False, "theme": "forest", "music_track": "ambient_forest"},
    {"zone_id": "kings_road", "zone_name": "King's Road", "description": "The main highway connecting towns", "level_min": 3, "level_max": 10, "is_safe_zone": False, "is_tutorial": False, "theme": "plains", "music_track": "ambient_wind"},
    {"zone_id": "silverkeep", "zone_name": "Silverkeep", "description": "An ancient dwarven fortress", "level_min": 15, "level_max": 25, "is_safe_zone": False, "is_tutorial": False, "theme": "dungeon", "music_track": "ambient_dungeon"},
    {"zone_id": "crimson_mines", "zone_name": "Crimson Mines", "description": "Abandoned mines with fire creatures", "level_min": 20, "level_max": 35, "is_safe_zone": False, "is_tutorial": False, "theme": "volcanic", "music_track": "ambient_lava"},
    {"zone_id": "sunken_temple", "zone_name": "Sunken Temple", "description": "An underwater temple of an ancient civilization", "level_min": 25, "level_max": 45, "is_safe_zone": False, "is_tutorial": False, "theme": "underwater", "music_track": "ambient_underwater"},
    {"zone_id": "frostpeak_mountain", "zone_name": "Frostpeak Mountain", "description": "A treacherous mountain range", "level_min": 30, "level_max": 50, "is_safe_zone": False, "is_tutorial": False, "theme": "snow", "music_track": "ambient_wind"},
    {"zone_id": "abyssal_plains", "zone_name": "Abyssal Plains", "description": "A corrupted wasteland", "level_min": 40, "level_max": 60, "is_safe_zone": False, "is_tutorial": False, "theme": "demonic", "music_track": "ambient_corruption"},
    {"zone_id": "void_rift", "zone_name": "Void Rift", "description": "A tear in reality itself", "level_min": 50, "level_max": 70, "is_safe_zone": False, "is_tutorial": False, "theme": "void", "music_track": "ambient_void"},
    {"zone_id": "crystal_caverns", "zone_name": "Crystal Caverns", "description": "Caves filled with magical crystals", "level_min": 10, "level_max": 20, "is_safe_zone": False, "is_tutorial": False, "theme": "arcane", "music_track": "ambient_crystal"},
    {"zone_id": "blackmarsh", "zone_name": "Blackmarsh", "description": "A dark swamp teeming with poison", "level_min": 18, "level_max": 30, "is_safe_zone": False, "is_tutorial": False, "theme": "swamp", "music_track": "ambient_swamp"},
]


def ensure_zones_exist(session):
    """Auto-create all required tables if they don't exist or have wrong schema."""
    from models.world import ZoneConfig
    from sqlalchemy import text
    from sqlalchemy.exc import ProgrammingError
    
    try:
        # Check existing tables - MySQL uses DATABASE()
        result = session.execute(text("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = DATABASE()
        """))
        existing_tables = [row[0] for row in result.fetchall()]
        
        # Check if zones need seeding
        try:
            zone_count = session.query(ZoneConfig).count()
        except Exception:
            zone_count = 0
        
        if zone_count > 0:
            return zone_count
    except ProgrammingError:
        return 0
    except Exception:
        return 0
    
    # Seed default zones
    for zone_data in DEFAULT_ZONES:
        zone = ZoneConfig(
            zone_id=zone_data["zone_id"],
            zone_name=zone_data["zone_name"],
            description=zone_data.get("description", ""),
            level_min=zone_data.get("level_min", 1),
            level_max=zone_data.get("level_max", 100),
            is_safe_zone=zone_data.get("is_safe_zone", False),
            is_tutorial=zone_data.get("is_tutorial", False),
            is_instanced=False,
            theme=zone_data.get("theme", "default"),
            music_track=zone_data.get("music_track"),
            sprite_theme=zone_data.get("theme"),
            monster_density=1.0,
            elite_spawn_chance=0.05,
            loot_quantity_multiplier=1.0,
            loot_quality_shift=0,
            currency_drop_multiplier=1.0,
            xp_multiplier=1.0,
            connections=[],
            world_event_eligible=[],
            ambient_sounds=[],
        )
        session.add(zone)
    
    session.flush()
    return len(DEFAULT_ZONES)


@admin_bp.route("/api/admin/login", methods=["POST"])
def admin_login():
    """Admin login - username and password only."""
    from database import db
    from models.user import User
    from utils.security import create_session
    
    data = request.get_json() or {}
    username = data.get('username', '').strip()
    password = data.get('password', '')
    
    if not username or not password:
        return jsonify({'success': False, 'error': 'Username and password required'}), 400
    
    with db.session_context() as session:
        user = session.query(User).filter_by(username=username).first()
        
        if not user:
            return jsonify({'success': False, 'error': 'Invalid credentials'}), 401
        
        if not user.is_active:
            return jsonify({'success': False, 'error': 'Account is disabled'}), 401
        
        if not user.is_admin:
            return jsonify({'success': False, 'error': 'Admin access required'}), 401
        
        if not verify_password(password, user.password_hash):
            return jsonify({'success': False, 'error': 'Invalid credentials'}), 401
        
        session_token = create_session(user.id, request.remote_addr, 'admin')
        
        import logging
        logger = logging.getLogger(__name__)
        logger.warning(f"[admin_login] Created session token: {session_token['token'][:30]}...")
        
        response_data = {
            'success': True,
            'token': session_token['token'],
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'admin_level': user.admin_level
            }
        }
        logger.warning(f"[admin_login] Response data: {response_data}")
        
        return jsonify(response_data)


@admin_bp.route("/api/admin/verify", methods=["GET"])
def admin_verify():
    """Verify admin session token."""
    from utils.security import get_session
    
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    if not token:
        return jsonify({'success': False, 'error': 'No token'}), 401
    
    session_data = get_session(token)
    if not session_data:
        return jsonify({'success': False, 'error': 'Invalid token'}), 401
    
    from database import db
    from models.user import User
    
    with db.session_context() as session:
        user = session.query(User).get(session_data['user_id'])
        if not user or not user.is_active or not user.is_admin:
            return jsonify({'success': False, 'error': 'Invalid session'}), 401
        
        return jsonify({
            'success': True,
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'admin_level': user.admin_level
            }
        })


@admin_bp.route("/api/admin/dashboard", methods=["GET"])
@require_admin(1)
def dashboard():
    """Get admin dashboard statistics."""
    from database import db
    from models.user import User
    from models.character import Character
    from models.chat import ChatMessage
    from models.admin import BugReport

    with db.session_context() as session:
        total_users = session.query(User).count()
        total_characters = session.query(Character).count()
        total_reports = session.query(BugReport).filter_by(status="open").count()

        return jsonify({
            "success": True,
            "dashboard": {
                "total_users": total_users,
                "total_characters": total_characters,
                "open_reports": total_reports,
            },
            "serverOnline": True,
            "uptimeSeconds": 0,
            "avgResponseTime": 0,
        })


@admin_bp.route("/api/admin/dashboard/stats", methods=["GET"])
@require_admin(1)
def dashboard_stats():
    """Get admin dashboard stats (alternative endpoint)."""
    from database import db
    from models.user import User
    from models.character import Character
    from models.admin import BugReport

    with db.session_context() as session:
        total_users = session.query(User).count()
        total_characters = session.query(Character).count()
        total_reports = session.query(BugReport).filter_by(status="open").count()

        return jsonify({
            "success": True,
            "stats": {
                "total_users": total_users,
                "total_characters": total_characters,
                "open_reports": total_reports,
            },
            "serverOnline": True,
            "uptimeSeconds": 0,
            "avgResponseTime": 0,
        })


@admin_bp.route("/api/admin/notifications", methods=["GET"])
@require_admin(1)
def notifications():
    """Get admin notifications."""
    from database import db
    from models.admin import BugReport

    with db.session_context() as session:
        open_reports = session.query(BugReport).filter_by(status="open").count()
        return jsonify({
            "success": True,
            "notifications": [
                {"id": 1, "message": f"{open_reports} open bug reports", "type": "warning"}
            ],
        })


@admin_bp.route("/api/admin/users", methods=["GET"])
@require_admin(1)
def list_users():
    """List all users."""
    from database import db
    from models.user import User
    from utils.helpers import paginate

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    admin_level = request.args.get("admin_level", type=int)

    with db.session_context() as session:
        query = session.query(User)
        if admin_level is not None:
            query = query.filter(User.admin_level == admin_level)
        users = query.all()
        paginated = paginate(users, page, per_page)

        return jsonify({
            "success": True,
            "users": [u.to_dict(include_sensitive=True) for u in paginated["items"]],
            "pagination": {k: v for k, v in paginated.items() if k != "items"},
        })


@admin_bp.route("/api/admin/users/<int:user_id>/ban", methods=["POST"])
@require_admin(2)
def ban_user(user_id):
    """Ban a user."""
    from database import db
    from models.user import User
    from models.admin import AdminAuditLog
    from utils.helpers import now_utc

    data = request.get_json()
    reason = data.get("reason", "")
    duration_hours = data.get("duration_hours")

    if not reason:
        raise ValidationError("Ban reason is required")

    with db.session_context() as session:
        user = session.query(User).get(user_id)
        if not user:
            raise NotFoundError("User not found")

        user.ban(reason, duration_hours)

        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="ban",
            target_type="user",
            target_id=str(user_id),
            details={"reason": reason, "duration_hours": duration_hours},
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()

        return jsonify({"success": True, "message": f"User {user.username} banned"})


@admin_bp.route("/api/admin/users/<int:user_id>/unban", methods=["POST"])
@require_admin(2)
def unban_user(user_id):
    """Unban a user."""
    from database import db
    from models.user import User
    from models.admin import AdminAuditLog

    with db.session_context() as session:
        user = session.query(User).get(user_id)
        if not user:
            raise NotFoundError("User not found")

        user.unban()

        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="unban",
            target_type="user",
            target_id=str(user_id),
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()

        return jsonify({"success": True, "message": f"User {user.username} unbanned"})


@admin_bp.route("/api/admin/users/<int:user_id>/access-level", methods=["PUT"])
@require_admin(3)
def set_user_access_level(user_id):
    """Set a user's admin access level."""
    from database import db
    from models.user import User
    from models.admin import AdminAuditLog

    data = request.get_json()
    admin_level = data.get("admin_level")
    is_admin = data.get("is_admin")

    if admin_level is None and is_admin is None:
        raise ValidationError("admin_level or is_admin is required")

    with db.session_context() as session:
        user = session.query(User).get(user_id)
        if not user:
            raise NotFoundError("User not found")

        changes = {}

        if admin_level is not None:
            admin_level = int(admin_level)
            if admin_level < 0 or admin_level > 3:
                raise ValidationError("admin_level must be 0-3")
            user.admin_level = admin_level
            changes["admin_level"] = admin_level

        if is_admin is not None:
            user.is_admin = bool(is_admin)
            changes["is_admin"] = user.is_admin

        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="set_access_level",
            target_type="user",
            target_id=str(user_id),
            details=changes,
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()

        level_names = {0: 'player', 1: 'mod', 2: 'admin', 3: 'superadmin'}
        level_name = level_names.get(user.admin_level, 'player')

        return jsonify({
            "success": True,
            "message": f"User {user.username} access level set to {level_name}",
            "admin_level": user.admin_level,
            "is_admin": user.is_admin
        })


@admin_bp.route("/api/admin/characters", methods=["GET"])
@require_admin(1)
def list_characters():
    """List all characters."""
    from database import db
    from models.character import Character
    from utils.helpers import paginate

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)

    with db.session_context() as session:
        characters = session.query(Character).all()
        paginated = paginate(characters, page, per_page)

        return jsonify({
            "success": True,
            "characters": [c.to_dict() for c in paginated["items"]],
            "pagination": {k: v for k, v in paginated.items() if k != "items"},
        })


@admin_bp.route("/api/admin/characters/classes", methods=["GET"])
@require_admin(1)
def character_classes():
    """Get list of available character classes."""
    classes = [
        "Warrior", "Mage", "Ranger", "Rogue", "Cleric",
        "Necromancer", "Berserker", "Paladin", "Druid", "Assassin"
    ]
    return jsonify({
        "success": True,
        "classes": classes
    })


@admin_bp.route("/api/admin/characters/<int:char_id>/inspect", methods=["POST"])
@require_admin(1)
def inspect_character(char_id):
    """Inspect a character's full data."""
    from database import db
    from models.character import Character

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        return jsonify({
            "success": True,
            "character": character.to_dict(include_sensitive=True),
        })


@admin_bp.route("/api/admin/items", methods=["GET"])
@require_admin(1)
def list_items():
    """List recent items."""
    from database import db
    from models.item import Item
    from utils.helpers import paginate

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)

    with db.session_context() as session:
        items = session.query(Item).order_by(Item.created_at.desc()).all()
        paginated = paginate(items, page, per_page)

        return jsonify({
            "success": True,
            "items": [i.to_dict() for i in paginated["items"]],
            "pagination": {k: v for k, v in paginated.items() if k != "items"},
        })


@admin_bp.route("/api/admin/items", methods=["POST"])
@require_admin(2)
def create_item():
    """Create a new item template."""
    from database import db
    from models.item import Item

    data = request.get_json()

    with db.session_context() as session:
        item = Item(
            name=data.get("name"),
            type=data.get("type"),
            rarity=data.get("rarity"),
            drop_rate=data.get("dropRate"),
            stackable=data.get("stackable", False),
            max_stack=data.get("maxStack", 99),
            description=data.get("description"),
            tradeable=True,
            circulation_count=0,
        )
        session.add(item)
        session.commit()

        return jsonify({
            "success": True,
            "message": "Item created successfully",
            "item": item.to_dict(),
        }), 201


@admin_bp.route("/api/admin/items/drop_rates", methods=["POST"])
@require_admin(2)
def set_drop_rates():
    """Set global drop rate multipliers."""
    from engine.economy import set_economy_multiplier, get_economy_status

    data = request.get_json()
    for key, value in data.items():
        set_economy_multiplier(key, value)

    return jsonify({
        "success": True,
        "message": "Drop rates updated",
        "economy": get_economy_status(),
    })


@admin_bp.route("/api/admin/reports", methods=["GET"])
@require_admin(1)
def list_reports():
    """List bug reports."""
    from database import db
    from models.admin import BugReport

    status = request.args.get("status")

    with db.session_context() as session:
        query = session.query(BugReport)
        if status:
            query = query.filter_by(status=status)

        reports = query.order_by(BugReport.created_at.desc()).all()
        return jsonify({
            "success": True,
            "reports": [r.to_dict() for r in reports],
        })


@admin_bp.route("/api/admin/reports/<int:report_id>/update", methods=["POST"])
@require_admin(1)
def update_report(report_id):
    """Update a bug report."""
    from database import db
    from models.admin import BugReport
    from utils.helpers import now_utc

    data = request.get_json()

    with db.session_context() as session:
        report = session.query(BugReport).get(report_id)
        if not report:
            raise NotFoundError("Report not found")

        if "status" in data:
            report.status = data["status"]
        if "assigned_admin_id" in data:
            report.assigned_admin_id = data["assigned_admin_id"]
        if "admin_notes" in data:
            report.admin_notes = data["admin_notes"]
        if "resolution" in data:
            report.resolution = data["resolution"]
        if report.status in ("fixed", "wontfix", "duplicate"):
            report.closed_at = now_utc()

        session.flush()
        return jsonify({"success": True, "message": "Report updated"})


@admin_bp.route("/api/admin/spawn/rate", methods=["POST"])
@require_admin(2)
def set_spawn_rate():
    """Set monster spawn rate."""
    data = request.get_json()
    rate = data.get("rate", 1.0)
    # In production, update zone configs
    return jsonify({"success": True, "message": f"Spawn rate set to {rate}"})


@admin_bp.route("/api/admin/spawn/density", methods=["POST"])
@require_admin(2)
def set_spawn_density():
    """Set monster spawn density."""
    data = request.get_json()
    density = data.get("density", 1.0)
    return jsonify({"success": True, "message": f"Spawn density set to {density}"})


@admin_bp.route("/api/admin/loot/quantity", methods=["POST"])
@require_admin(2)
def set_loot_quantity():
    """Set loot quantity multiplier."""
    from engine.economy import set_economy_multiplier

    data = request.get_json()
    multiplier = data.get("multiplier", 1.0)
    set_economy_multiplier("drop_rate", multiplier)
    return jsonify({"success": True, "message": f"Loot quantity multiplier set to {multiplier}"})


@admin_bp.route("/api/admin/loot/quality", methods=["POST"])
@require_admin(2)
def set_loot_quality():
    """Set loot quality shift."""
    data = request.get_json()
    shift = data.get("shift", 0)
    return jsonify({"success": True, "message": f"Loot quality shift set to {shift}"})


@admin_bp.route("/api/admin/minion-recovery", methods=["POST"])
@require_admin(1)
def minion_recovery():
    """Trigger minion recovery for all affected players."""
    from engine.crash_recovery import recover_pending_operations
    from database import db

    with db.session_context() as session:
        stats = recover_pending_operations(session, operation_type="minion_dismissal")
        return jsonify({"success": True, "recovery_stats": stats})


@admin_bp.route("/api/admin/minion-recovery/<minion_id>/force-return", methods=["POST"])
@require_admin(1)
def force_minion_return(minion_id):
    """Force a minion to return to its owner."""
    from engine.minions import recover_minion

    carry_system = {}  # In production, load from database
    minion = recover_minion(minion_id, carry_system)

    if not minion:
        raise NotFoundError("Minion not found in carry system")

    return jsonify({"success": True, "message": "Minion returned", "minion": minion})


@admin_bp.route("/api/admin/server/settings", methods=["GET"])
@require_admin(2)
def get_server_settings():
    """Get server-wide settings."""
    from database import db
    from models.admin import AdminSettings
    from config import get_config

    config = get_config()

    with db.session_context() as session:
        settings = session.query(AdminSettings).all()
        overrides = {s.setting_key: s.get_typed_value() for s in settings}

        return jsonify({
            "success": True,
            "config": {
                "app_name": config.APP_NAME,
                "version": config.APP_VERSION,
                "maintenance_mode": config.MAINTENANCE_MODE,
                "server_region": config.SERVER_REGION,
                "drop_rate_multiplier": config.DROP_RATE_MULTIPLIER,
                "xp_multiplier": config.XP_MULTIPLIER,
                "currency_multiplier": config.CURRENCY_MULTIPLIER,
            },
            "overrides": overrides,
        })


@admin_bp.route("/api/admin/server/settings", methods=["POST"])
@require_admin(3)
def update_server_settings():
    """Update server-wide settings."""
    from database import db
    from models.admin import AdminSettings
    from utils.helpers import now_utc

    data = request.get_json()

    with db.session_context() as session:
        for key, value in data.items():
            setting = session.query(AdminSettings).filter_by(setting_key=key).first()
            if setting:
                setting.setting_value = str(value)
                setting.last_modified_by = g.admin_user.id
                setting.last_modified_at = now_utc()
            else:
                setting = AdminSettings(
                    setting_key=key,
                    setting_value=str(value),
                    last_modified_by=g.admin_user.id,
                )
                session.add(setting)

        session.flush()
        return jsonify({"success": True, "message": "Server settings updated"})


@admin_bp.route("/api/admin/logs", methods=["GET"])
@require_admin(1)
def list_audit_logs():
    """Get audit logs with filtering."""
    from database import db
    from models.admin import AdminAuditLog
    from models.user import User

    admin_id = request.args.get("adminId", type=int)
    action = request.args.get("action")
    date_from = request.args.get("from")
    date_to = request.args.get("to")
    search = request.args.get("search")
    limit = request.args.get("limit", 50, type=int)
    offset = request.args.get("offset", 0, type=int)

    with db.session_context() as session:
        query = session.query(AdminAuditLog)
        
        if admin_id:
            query = query.filter_by(admin_id=admin_id)
        if action:
            query = query.filter_by(action=action)
        if date_from:
            query = query.filter(AdminAuditLog.timestamp >= date_from)
        if date_to:
            query = query.filter(AdminAuditLog.timestamp <= date_to)
        
        total = query.count()
        logs = query.order_by(AdminAuditLog.timestamp.desc()).offset(offset).limit(limit).all()
        
        return jsonify({
            "success": True,
            "logs": [log.to_dict() for log in logs],
            "total": total,
        })


@admin_bp.route("/api/admin/skins", methods=["GET"])
@require_admin(1)
def list_skins():
    """Get all skins."""
    from database import db
    from models.admin import AdminSettings
    
    with db.session_context() as session:
        skins_setting = session.query(AdminSettings).filter_by(setting_key="skins").first()
        skins = []
        if skins_setting and skins_setting.setting_type == "json":
            import json
            skins = json.loads(skins_setting.setting_value)
        
        return jsonify({
            "success": True,
            "skins": skins,
        })


@admin_bp.route("/api/admin/sprites/generate", methods=["POST"])
@require_admin(2)
def generate_sprites():
    """Generate character class sprites."""
    import subprocess
    import os
    
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sprite_script = os.path.join(base_dir, 'generate_sprites.py')
    
    try:
        result = subprocess.run(
            ['python3', sprite_script],
            capture_output=True,
            text=True,
            timeout=120,
            cwd=base_dir
        )
        
        return jsonify({
            "success": True,
            "message": "Sprites generated successfully",
            "output": result.stdout[-2000:] if result.stdout else "",
            "errors": result.stderr[-500:] if result.stderr else "",
        })
    except subprocess.TimeoutExpired:
        return jsonify({
            "success": False,
            "error": "Sprite generation timed out",
        }), 500
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e),
        }), 500


@admin_bp.route("/api/admin/sprites/status", methods=["GET"])
@require_admin(1)
def sprite_status():
    """Get sprite generation status."""
    import os
    
    sprite_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        'frontend', 'assets', 'sprites', 'classes'
    )
    
    sprite_files = []
    if os.path.exists(sprite_dir):
        sprite_files = [f for f in os.listdir(sprite_dir) if f.endswith('.png')]
    
    return jsonify({
        "success": True,
        "sprite_count": len(sprite_files),
        "sprites": sprite_files[:20],
        "sprite_dir": sprite_dir,
    })


@admin_bp.route("/api/admin/realm/status", methods=["GET"])
@require_admin(2)
def realm_status():
    """Get overall realm/server status."""
    from database import db
    from models.world import ZoneConfig
    from models.admin import AdminSettings
    
    with db.session_context() as session:
        ensure_zones_exist(session)
        
        try:
            zones = session.query(ZoneConfig).all()
        except Exception:
            zones = []
        
        zone_list = []
        for zone in zones:
            zone_list.append({
                "zone_id": zone.zone_id,
                "zone_name": zone.zone_name,
                "theme": zone.theme,
                "level_range": f"{zone.level_min}-{zone.level_max}",
                "is_safe_zone": zone.is_safe_zone,
                "monster_density": zone.monster_density,
                "status": "active"
            })
        
        global_settings = {}
        try:
            settings = session.query(AdminSettings).filter_by(setting_key="realm_settings").first()
            if settings and settings.setting_type == "json":
                import json
                global_settings = json.loads(settings.setting_value)
        except Exception:
            pass
        
        return jsonify({
            "success": True,
            "realm_status": "online",
            "total_zones": len(zones),
            "active_zones": len([z for z in zone_list if z["status"] == "active"]),
            "zones": zone_list,
            "global_settings": global_settings,
        })


@admin_bp.route("/api/admin/realm/zone/<zone_id>/start", methods=["POST"])
@require_admin(2)
def realm_start_zone(zone_id):
    """Start a specific zone (activates spawns, NPCs, events)."""
    from database import db
    from models.world import ZoneConfig
    from models.admin import AdminAuditLog
    
    data = request.get_json() or {}
    load_npcs = data.get("load_npcs", True)
    load_spawns = data.get("load_spawns", True)
    load_dungeons = data.get("load_dungeons", True)
    
    with db.session_context() as session:
        zone = session.query(ZoneConfig).filter_by(zone_id=zone_id).first()
        if not zone:
            raise NotFoundError(f"Zone '{zone_id}' not found")
        
        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="start_zone",
            target_type="zone",
            target_id=zone_id,
            details={
                "load_npcs": load_npcs,
                "load_spawns": load_spawns,
                "load_dungeons": load_dungeons
            },
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": f"Zone '{zone.zone_name}' started",
            "zone_id": zone_id,
            "npcs_loaded": load_npcs,
            "spawns_loaded": load_spawns,
            "dungeons_loaded": load_dungeons,
        })


@admin_bp.route("/api/admin/realm/zone/<zone_id>/stop", methods=["POST"])
@require_admin(2)
def realm_stop_zone(zone_id):
    """Stop a specific zone (deactivates spawns, NPCs, events)."""
    from database import db
    from models.world import ZoneConfig
    from models.admin import AdminAuditLog
    
    with db.session_context() as session:
        zone = session.query(ZoneConfig).filter_by(zone_id=zone_id).first()
        if not zone:
            raise NotFoundError(f"Zone '{zone_id}' not found")
        
        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="stop_zone",
            target_type="zone",
            target_id=zone_id,
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": f"Zone '{zone.zone_name}' stopped",
            "zone_id": zone_id,
        })


@admin_bp.route("/api/admin/realm/start-all", methods=["POST"])
@require_admin(2)
def realm_start_all():
    """Start all zones sequentially or in parallel."""
    from database import db
    from models.world import ZoneConfig
    from models.admin import AdminAuditLog
    
    data = request.get_json() or {}
    sequential = data.get("sequential", False)
    delay = data.get("delay", 1.0)
    
    with db.session_context() as session:
        ensure_zones_exist(session)
        
        try:
            zones = session.query(ZoneConfig).order_by(ZoneConfig.level_min).all()
        except Exception:
            zones = []
        
        zone_results = []
        for i, zone in enumerate(zones):
            zone_results.append({
                "zone_id": zone.zone_id,
                "zone_name": zone.zone_name,
                "order": i + 1,
                "status": "queued"
            })
        
        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="start_all_zones",
            target_type="realm",
            target_id="all",
            details={"sequential": sequential, "delay": delay, "zone_count": len(zones)},
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": f"Startup sequence initiated for {len(zones)} zones",
            "mode": "sequential" if sequential else "parallel",
            "zones": zone_results,
        })


@admin_bp.route("/api/admin/realm/stop-all", methods=["POST"])
@require_admin(2)
def realm_stop_all():
    """Stop all active zones."""
    from database import db
    from models.world import ZoneConfig
    from models.admin import AdminAuditLog
    
    with db.session_context() as session:
        ensure_zones_exist(session)
        
        try:
            zones = session.query(ZoneConfig).all()
        except Exception:
            zones = []
        
        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="stop_all_zones",
            target_type="realm",
            target_id="all",
            details={"zone_count": len(zones)},
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": f"All {len(zones)} zones stopped",
        })


@admin_bp.route("/api/admin/realm/settings", methods=["GET", "PUT"])
@require_admin(2)
def realm_settings():
    """Get or update global realm settings."""
    from database import db
    from models.admin import AdminSettings
    
    if request.method == "GET":
        with db.session_context() as session:
            settings = session.query(AdminSettings).filter_by(setting_key="realm_settings").first()
            if settings and settings.setting_type == "json":
                import json
                return jsonify({
                    "success": True,
                    "settings": json.loads(settings.setting_value)
                })
            return jsonify({
                "success": True,
                "settings": {
                    "global_spawn_rate": 1.0,
                    "global_loot_multiplier": 1.0,
                    "npc_enabled": True,
                    "event_enabled": True,
                    "pvp_enabled": False,
                }
            })
    
    else:
        data = request.get_json()
        
        with db.session_context() as session:
            settings = session.query(AdminSettings).filter_by(setting_key="realm_settings").first()
            import json
            
            if not settings:
                settings = AdminSettings(
                    setting_key="realm_settings",
                    setting_type="json",
                    description="Global realm/server settings"
                )
                session.add(settings)
            
            current_settings = {}
            if settings.setting_value:
                current_settings = json.loads(settings.setting_value)
            
            current_settings.update(data)
            settings.setting_value = json.dumps(current_settings)
            settings.last_modified_by = g.admin_user.id
            
            session.flush()
            
            audit = AdminAuditLog(
                admin_id=g.admin_user.id,
                action="update_realm_settings",
                target_type="realm",
                target_id="global",
                details=data,
                ip_address=request.remote_addr,
            )
            session.add(audit)
            session.flush()
            
            return jsonify({
                "success": True,
                "message": "Realm settings updated",
                "settings": current_settings,
            })


@admin_bp.route("/api/admin/realm/spawn-rate", methods=["POST"])
@require_admin(2)
def realm_spawn_rate():
    """Set global spawn rate multiplier."""
    from database import db
    from models.admin import AdminSettings
    
    data = request.get_json()
    rate = float(data.get("rate", 1.0))
    
    if rate < 0 or rate > 10:
        raise ValidationError("Spawn rate must be between 0 and 10")
    
    with db.session_context() as session:
        settings = session.query(AdminSettings).filter_by(setting_key="realm_settings").first()
        import json
        
        if not settings:
            settings = AdminSettings(
                setting_key="realm_settings",
                setting_type="json",
                description="Global realm/server settings"
            )
            session.add(settings)
        
        current_settings = {}
        if settings.setting_value:
            current_settings = json.loads(settings.setting_value)
        
        current_settings["global_spawn_rate"] = rate
        settings.setting_value = json.dumps(current_settings)
        settings.last_modified_by = g.admin_user.id
        
        audit = AdminAuditLog(
            admin_id=g.admin_user.id,
            action="set_spawn_rate",
            target_type="realm",
            target_id="global",
            details={"rate": rate},
            ip_address=request.remote_addr,
        )
        session.add(audit)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": f"Global spawn rate set to {rate}x",
            "spawn_rate": rate,
        })


@admin_bp.route("/api/admin/realm/zone/<zone_id>/settings", methods=["GET", "PUT"])
@require_admin(2)
def realm_zone_settings(zone_id):
    """Get or update zone-specific settings."""
    from database import db
    from models.world import ZoneConfig
    
    with db.session_context() as session:
        zone = session.query(ZoneConfig).filter_by(zone_id=zone_id).first()
        if not zone:
            raise NotFoundError(f"Zone '{zone_id}' not found")
        
        if request.method == "GET":
            return jsonify({
                "success": True,
                "zone_id": zone_id,
                "zone_name": zone.zone_name,
                "settings": {
                    "monster_density": zone.monster_density,
                    "monster_respawn_time": zone.monster_respawn_time,
                    "elite_spawn_chance": zone.elite_spawn_chance,
                    "loot_quantity_multiplier": zone.loot_quantity_multiplier,
                    "loot_quality_shift": zone.loot_quality_shift,
                }
            })
        else:
            data = request.get_json()
            
            if "monster_density" in data:
                zone.monster_density = float(data["monster_density"])
            if "monster_respawn_time" in data:
                zone.monster_respawn_time = int(data["monster_respawn_time"])
            if "elite_spawn_chance" in data:
                zone.elite_spawn_chance = float(data["elite_spawn_chance"])
            if "loot_quantity_multiplier" in data:
                zone.loot_quantity_multiplier = float(data["loot_quantity_multiplier"])
            if "loot_quality_shift" in data:
                zone.loot_quality_shift = int(data["loot_quality_shift"])
            
            session.flush()
            
            return jsonify({
                "success": True,
                "message": f"Zone '{zone.zone_name}' settings updated",
            })
