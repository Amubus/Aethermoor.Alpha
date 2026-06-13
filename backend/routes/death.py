"""
Aethermoor - Death & Respawn Routes

Handles character death, respawning, and spawn point management.
"""

from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.broadcast import get_sid
from utils.url_utils import get_base_url

death_bp = Blueprint("death", __name__)


def _broadcast_death(char_id, cause):
    """Broadcast death event to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    socketio.emit('death', {'cause': cause}, room=sid)


@death_bp.route("/api/game/death", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def handle_death():
    """
    Handle character death.
    - Increments death counter
    - XP loss (10%)
    - Hardcore characters are permanently deleted
    - Broadcasts death event to player
    """
    from database import db
    from models.character import Character

    data = request.get_json()
    char_id = data.get("character_id")
    cause = data.get("cause", "unknown")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if not character.is_alive:
            raise GameError("Character is already dead")

        result = character.handle_death(session)

        _broadcast_death(char_id, cause)

        return jsonify({
            "success": True,
            **result,
        })


@death_bp.route("/api/game/respawn", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=5, window=60)
def respawn():
    """
    Respawn the character at their saved spawn point.
    If no spawn point is set, respawns at the default town (Coastal Village).
    """
    from database import db
    from models.character import Character

    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.is_alive:
            raise GameError("Character is already alive")

        # Use saved spawn point, or default to Coastal Village spawn
        if character.spawn_zone:
            spawn_zone = character.spawn_zone
            spawn_x = character.spawn_x
            spawn_y = character.spawn_y
        else:
            spawn_zone = "coastal_village"
            spawn_x = 50.0
            spawn_y = 50.0

        character.respawn(session, spawn_x, spawn_y, spawn_zone)

        base_url = get_base_url()

        return jsonify({
            "success": True,
            "message": f"Respawned at {spawn_zone}",
            "position": {
                "x": character.position_x,
                "y": character.position_y,
            },
            "zone": character.current_zone,
            "hp": character.hp,
            "max_hp": character.max_hp,
            "mana": character.mana,
            "max_mana": character.max_mana,
        })


@death_bp.route("/api/game/respawn-at", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def respawn_at():
    """
    Respawn at a specific waypoint or location.
    Can respawn at any unlocked waypoint.
    """
    from database import db
    from models.character import Character
    from models.world import CharacterWaypoint

    data = request.get_json()
    char_id = data.get("character_id")
    waypoint_id = data.get("waypoint_id")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        # If waypoint_id provided, validate it belongs to character
        if waypoint_id:
            waypoint = session.query(CharacterWaypoint).filter_by(
                id=waypoint_id,
                character_id=char_id
            ).first()
            if not waypoint:
                raise GameError("Waypoint not found or not unlocked")

            spawn_zone = waypoint.zone.zone_id if waypoint.zone else waypoint.waypoint_name
            spawn_x = waypoint.position_x
            spawn_y = waypoint.position_y
        else:
            # Use saved spawn point
            spawn_zone = character.spawn_zone or "coastal_village"
            spawn_x = character.spawn_x
            spawn_y = character.spawn_y

        character.respawn(session, spawn_x, spawn_y, spawn_zone)

        return jsonify({
            "success": True,
            "message": f"Respawned at {spawn_zone}",
            "position": {
                "x": character.position_x,
                "y": character.position_y,
            },
            "zone": character.current_zone,
        })


@death_bp.route("/api/game/set-spawn-point", methods=["POST"])
@require_auth
@rate_limit(key="navigation", limit=10, window=60)
def set_spawn_point():
    """
    Set the character's spawn point.
    Can be set to any unlocked waypoint, or to the default town.
    
    Options:
    - waypoint_id: Set spawn to a specific unlocked waypoint
    - zone: Set spawn to a specific zone (costs gold)
    - default: Reset spawn to the starting town (free)
    """
    from database import db
    from models.character import Character
    from models.world import CharacterWaypoint, ZoneConfig

    data = request.get_json()
    char_id = data.get("character_id")
    waypoint_id = data.get("waypoint_id")
    zone_id = data.get("zone_id")
    use_default = data.get("default", False)

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        # Option 1: Use a specific unlocked waypoint
        if waypoint_id:
            waypoint = session.query(CharacterWaypoint).filter_by(
                id=waypoint_id,
                character_id=char_id
            ).first()
            if not waypoint:
                raise GameError("Waypoint not found or not unlocked")

            result = character.set_spawn_point(
                session,
                zone=waypoint.waypoint_name,
                x=waypoint.position_x,
                y=waypoint.position_y,
                waypoint_id=waypoint_id
            )
            return jsonify({
                "success": True,
                "message": f"Spawn point set to {waypoint.waypoint_name}",
                **result,
            })

        # Option 2: Set to a specific zone (costs gold)
        elif zone_id:
            zone = session.query(ZoneConfig).filter_by(zone_id=zone_id).first()
            if not zone:
                raise NotFoundError("Zone not found")

            # Check if zone is accessible
            if character.level < (zone.level_range_min if hasattr(zone, 'level_range_min') else 1):
                raise GameError(f"Must be level {zone.level_range_min if hasattr(zone, 'level_range_min') else 1}+ to set spawn here")

            # Cost: 500 gold for custom zone spawn
            gold_cost = 500
            if character.gold < gold_cost:
                raise GameError(f"Not enough gold. Need {gold_cost} gold.")

            character.gold -= gold_cost
            result = character.set_spawn_point(
                session,
                zone=zone_id,
                x=zone.spawn_x if hasattr(zone, 'spawn_x') else 50.0,
                y=zone.spawn_y if hasattr(zone, 'spawn_y') else 50.0,
                waypoint_id=None
            )
            return jsonify({
                "success": True,
                "message": f"Spawn point set to {zone.zone_name}. {gold_cost} gold spent.",
                "gold_spent": gold_cost,
                "gold_remaining": character.gold,
                **result,
            })

        # Option 3: Reset to default (Coastal Village - free)
        elif use_default:
            result = character.set_spawn_point(
                session,
                zone="coastal_village",
                x=50.0,
                y=50.0,
                waypoint_id=None
            )
            return jsonify({
                "success": True,
                "message": "Spawn point reset to Coastal Village",
                **result,
            })

        else:
            raise ValidationError("Must specify waypoint_id, zone_id, or use_default=true")


@death_bp.route("/api/game/get-spawn-point", methods=["GET"])
@require_auth
def get_spawn_point():
    """Get the character's current spawn point."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    from database import db
    from models.character import Character

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        return jsonify({
            "success": True,
            "spawn_zone": character.spawn_zone,
            "spawn_x": character.spawn_x,
            "spawn_y": character.spawn_y,
            "current_zone": character.current_zone,
            "is_alive": character.is_alive,
        })


@death_bp.route("/api/game/waypoints", methods=["GET"])
@require_auth
def get_unlocked_waypoints():
    """Get all unlocked waypoints for the character."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    from database import db
    from models.character import Character
    from models.world import CharacterWaypoint

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        waypoints = session.query(CharacterWaypoint).filter_by(
            character_id=char_id,
            is_active=True
        ).all()

        return jsonify({
            "success": True,
            "waypoints": [w.to_dict() for w in waypoints],
            "spawn_point": {
                "zone": character.spawn_zone,
                "x": character.spawn_x,
                "y": character.spawn_y,
            },
        })


@death_bp.route("/api/game/waypoints/unlock", methods=["POST"])
@require_auth
@rate_limit(key="navigation", limit=5, window=60)
def unlock_waypoint():
    """
    Unlock a waypoint in the current zone.
    Waypoints are unlocked by visiting them in the world.
    """
    from database import db
    from models.character import Character
    from models.world import CharacterWaypoint, ZoneConfig

    data = request.get_json()
    char_id = data.get("character_id")
    zone_id = data.get("zone_id")

    if not char_id or not zone_id:
        raise ValidationError("character_id and zone_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        zone = session.query(ZoneConfig).filter_by(zone_id=zone_id).first()
        if not zone:
            raise NotFoundError("Zone not found")

        # Check if already unlocked
        existing = session.query(CharacterWaypoint).filter_by(
            character_id=char_id,
            zone_id=zone.id
        ).first()
        if existing:
            return jsonify({
                "success": True,
                "message": "Waypoint already unlocked",
                "waypoint": existing.to_dict(),
            })

        # Create new waypoint
        waypoint = CharacterWaypoint(
            character_id=char_id,
            zone_id=zone.id,
            waypoint_name=zone.zone_name,
            position_x=zone.spawn_x if hasattr(zone, 'spawn_x') else 50.0,
            position_y=zone.spawn_y if hasattr(zone, 'spawn_y') else 50.0,
            is_active=True,
        )
        session.add(waypoint)
        session.flush()

        return jsonify({
            "success": True,
            "message": f"Waypoint unlocked: {zone.zone_name}",
            "waypoint": waypoint.to_dict(),
        })
