"""
Aethermoor - Dev Tools Routes

Admin-only developer endpoints for testing and debugging:
- Item creation
- XP/Gold granting
- Event triggering
- World debugging
- Test login (login as any player without password)
"""

from flask import Blueprint, request, jsonify
from utils.security import require_auth, admin_required
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.broadcast import broadcast_to_all, get_sid
import uuid

dev_bp = Blueprint("dev", __name__, url_prefix="/api/admin/dev")


@dev_bp.route("/create-item", methods=["POST"])
@require_auth
@admin_required
def create_item():
    """
    Create a custom item template.
    Optionally grant to a specific character.
    """
    from database import db
    from models.item import ItemTemplate
    from models.character import Character
    
    data = request.get_json()
    
    name = data.get("name")
    item_type = data.get("type", "material")
    rarity = data.get("rarity", "common")
    level = data.get("level", 1)
    damage = data.get("damage", 0)
    armor = data.get("armor", 0)
    hp = data.get("hp", 0)
    strength = data.get("str", 0)
    dexterity = data.get("dex", 0)
    intelligence = data.get("int", 0)
    description = data.get("desc", "")
    target_char = data.get("target")
    
    if not name:
        raise ValidationError("Item name is required")
    
    # Create item template
    template = ItemTemplate(
        name=name,
        item_type=item_type,
        rarity=rarity,
        level=level,
        base_damage=damage,
        base_armor=armor,
        hp_bonus=hp,
        strength_bonus=strength,
        dexterity_bonus=dexterity,
        intelligence_bonus=intelligence,
        description=description,
        sprite_id=f"custom_{uuid.uuid4().hex[:8]}",
        is_custom=True,
        created_by="admin"
    )
    db.session.add(template)
    db.session.flush()
    
    result = {
        "success": True,
        "item_id": template.id,
        "item_name": name,
        "message": f"Item '{name}' created"
    }
    
    # If target character specified, grant the item
    if target_char:
        character = db.session.query(Character).filter_by(name=target_char).first()
        if not character:
            raise NotFoundError(f"Character '{target_char}' not found")
        
        from models.inventory import CharacterInventory
        inv = CharacterInventory(
            character_id=character.id,
            item_id=template.id,
            slot=-1,  # New item goes to new slot
            quantity=1,
            is_equipped=False
        )
        db.session.add(inv)
        result["granted_to"] = target_char
        result["message"] = f"Item '{name}' created and granted to {target_char}"
    
    db.session.commit()
    return jsonify(result)


@dev_bp.route("/grant-xp", methods=["POST"])
@require_auth
@admin_required
def grant_xp():
    """Grant XP to a character."""
    from database import db
    from models.character import Character
    
    data = request.get_json()
    char_name = data.get("character_name")
    amount = data.get("amount", 0)
    
    if not char_name:
        raise ValidationError("Character name is required")
    
    character = db.session.query(Character).filter_by(name=char_name).first()
    if not character:
        raise NotFoundError(f"Character '{char_name}' not found")
    
    character.add_xp(amount, db.session)
    
    return jsonify({
        "success": True,
        "character": char_name,
        "xp_granted": amount,
        "new_xp": character.xp,
        "new_level": character.level
    })


@dev_bp.route("/grant-gold", methods=["POST"])
@require_auth
@admin_required
def grant_gold():
    """Grant gold to a character."""
    from database import db
    from models.character import Character
    
    data = request.get_json()
    char_name = data.get("character_name")
    amount = data.get("amount", 0)
    
    if not char_name:
        raise ValidationError("Character name is required")
    
    character = db.session.query(Character).filter_by(name=char_name).first()
    if not character:
        raise NotFoundError(f"Character '{char_name}' not found")
    
    character.gold += amount
    db.session.commit()
    
    return jsonify({
        "success": True,
        "character": char_name,
        "gold_granted": amount,
        "new_gold": character.gold
    })


@dev_bp.route("/force-level-up", methods=["POST"])
@require_auth
@admin_required
def force_level_up():
    """Force a character to level up."""
    from database import db
    from models.character import Character
    
    data = request.get_json()
    char_name = data.get("character_name")
    
    if not char_name:
        raise ValidationError("Character name is required")
    
    character = db.session.query(Character).filter_by(name=char_name).first()
    if not character:
        raise NotFoundError(f"Character '{char_name}' not found")
    
    # Calculate XP needed for next level
    from models.character import Character
    xp_for_next = Character.calculate_xp_for_level(character.level + 1)
    
    # Grant enough XP to level up
    xp_needed = xp_for_next - character.xp + 1
    character.add_xp(xp_needed, db.session)
    
    return jsonify({
        "success": True,
        "character": char_name,
        "new_level": character.level,
        "new_xp": character.xp
    })


@dev_bp.route("/trigger-event", methods=["POST"])
@require_auth
@admin_required
def trigger_event():
    """Trigger a game event."""
    from database import db
    from models.game_state import GameEvent
    
    data = request.get_json()
    event_type = data.get("event_type", "custom")
    custom_name = data.get("custom_name")
    duration_minutes = data.get("duration_minutes", 60)
    
    event = GameEvent(
        event_type=event_type if event_type != "custom" else custom_name,
        start_time=db.func.now(),
        end_time=db.func.datetime('now', f'+{duration_minutes} minutes'),
        is_active=True,
        multiplier_xp=2.0 if event_type == "double_xp" else 1.0,
        multiplier_drop=2.0 if event_type == "double_drop" else 1.0,
        description=f"Admin triggered {event_type} event"
    )
    db.session.add(event)
    db.session.commit()
    
    # Broadcast event start
    broadcast_to_all({
        "type": "game_event",
        "data": {
            "event_type": event_type,
            "duration_minutes": duration_minutes,
            "message": f"{event_type.replace('_', ' ').title()} event started!"
        }
    })
    
    return jsonify({
        "success": True,
        "event_id": event.id,
        "event_type": event_type,
        "duration_minutes": duration_minutes
    })


@dev_bp.route("/stop-event", methods=["POST"])
@require_auth
@admin_required
def stop_event():
    """Stop the current active event."""
    from database import db
    from models.game_state import GameEvent
    
    active_event = db.session.query(GameEvent).filter_by(is_active=True).first()
    if not active_event:
        return jsonify({
            "success": False,
            "error": "No active event to stop"
        })
    
    active_event.is_active = False
    db.session.commit()
    
    broadcast_to_all({
        "type": "event_ended",
        "data": {
            "event_type": active_event.event_type,
            "message": "Current event has ended"
        }
    })
    
    return jsonify({
        "success": True,
        "message": "Event stopped"
    })


@dev_bp.route("/teleport", methods=["POST"])
@require_auth
@admin_required
def teleport():
    """Teleport a character to a specific location."""
    from database import db
    from models.character import Character
    
    data = request.get_json()
    char_name = data.get("character_name")
    zone_id = data.get("zone_id")
    x = data.get("x", 50)
    y = data.get("y", 50)
    
    if not char_name:
        raise ValidationError("Character name is required")
    
    character = db.session.query(Character).filter_by(name=char_name).first()
    if not character:
        raise NotFoundError(f"Character '{char_name}' not found")
    
    character.position_x = x
    character.position_y = y
    character.current_zone = zone_id
    db.session.commit()
    
    # Notify character via WebSocket
    socketio = getattr(request.app, 'socketio', None)
    if socketio:
        sid = get_sid(character.id)
        if sid:
            socketio.emit('teleport', {
                'zone': zone_id,
                'x': x,
                'y': y
            }, room=sid)
    
    return jsonify({
        "success": True,
        "character": char_name,
        "new_zone": zone_id,
        "position": {"x": x, "y": y}
    })


@dev_bp.route("/spawn-monster", methods=["POST"])
@require_auth
@admin_required
def spawn_monster():
    """Spawn a monster at a specific location."""
    from database import db
    from models.monster import MonsterTemplate, ZoneInstance
    
    data = request.get_json()
    zone_id = data.get("zone_id")
    x = data.get("x", 50)
    y = data.get("y", 50)
    monster_type = data.get("monster_type", "test_monster")
    
    if not zone_id:
        raise ValidationError("Zone ID is required")
    
    # Get zone instance or create one
    zone = db.session.query(ZoneInstance).filter_by(zone_id=zone_id).first()
    if not zone:
        raise NotFoundError(f"Zone '{zone_id}' not found")
    
    # Get monster template
    template = db.session.query(MonsterTemplate).filter_by(template_id=monster_type).first()
    if not template:
        # Create a test monster
        monster_id = f"test_{uuid.uuid4().hex[:8]}"
    else:
        monster_id = template.template_id
    
    # Broadcast spawn to zone
    socketio = getattr(request.app, 'socketio', None)
    if socketio:
        socketio.emit('admin_spawn', {
            'monster_id': monster_id,
            'zone_id': zone_id,
            'x': x,
            'y': y,
            'monster_type': monster_type
        }, room=f'zone_{zone_id}')
    
    return jsonify({
        "success": True,
        "monster_id": monster_id,
        "zone_id": zone_id,
        "position": {"x": x, "y": y}
    })


@dev_bp.route("/test-login", methods=["POST"])
@require_auth
@admin_required
def test_login():
    """
    Admin test login - create a session token for any player
    without needing their password. All actions are logged.
    """
    from database import db
    from models.user import User
    from models.character import Character
    from utils.security import generate_session_token
    import jwt
    from datetime import datetime, timedelta
    from config import Config
    
    data = request.get_json()
    username = data.get("username")
    character_name = data.get("character_name")
    
    if not username:
        raise ValidationError("Username is required")
    
    # Find user
    user = db.session.query(User).filter_by(username=username).first()
    if not user:
        raise NotFoundError(f"User '{username}' not found")
    
    # Find character if specified
    character = None
    if character_name:
        character = db.session.query(Character).filter_by(
            name=character_name,
            player_id=user.id
        ).first()
        if not character:
            raise NotFoundError(f"Character '{character_name}' not found for user '{username}'")
    else:
        # Use first character
        character = db.session.query(Character).filter_by(player_id=user.id).first()
    
    # Create test token
    token_data = {
        "user_id": user.id,
        "character_id": character.id if character else None,
        "is_test_mode": True,
        "admin_testing": True,
        "exp": datetime.utcnow() + timedelta(hours=2)
    }
    
    token = jwt.encode(token_data, Config.SECRET_KEY, algorithm="HS256")
    
    # Log the test login
    from models.admin import AuditLog
    log = AuditLog(
        admin_id=user.id,
        action="test_login",
        target_type="user",
        target_id=user.id,
        details=f"Admin test login as {username}" + (f" (character: {character_name})" if character_name else ""),
        ip_address=request.remote_addr
    )
    db.session.add(log)
    db.session.commit()
    
    return jsonify({
        "success": True,
        "token": token,
        "user_id": user.id,
        "character_id": character.id if character else None,
        "character_name": character.name if character else None,
        "message": f"Test mode active as {username}"
    })


@dev_bp.route("/get-zone-data", methods=["GET"])
@require_auth
@admin_required
def get_zone_data():
    """Get detailed zone information."""
    zone_id = request.args.get("zone_id")
    
    if not zone_id:
        raise ValidationError("Zone ID is required")
    
    from database import db
    from models.world import ZoneConfig
    
    zone = db.session.query(ZoneConfig).filter_by(zone_id=zone_id).first()
    if not zone:
        raise NotFoundError(f"Zone '{zone_id}' not found")
    
    return jsonify({
        "success": True,
        "zone": zone.to_dict()
    })
