"""
Aethermoor - Housing Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError

housing_bp = Blueprint("housing", __name__)


@housing_bp.route("/api/housing/info", methods=["GET"])
@require_auth
def get_housing():
    """Get character's housing info."""
    from database import db
    from models.housing import Housing

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        housing = session.query(Housing).filter_by(character_id=char_id).first()
        if not housing:
            return jsonify({"success": True, "housing": None, "message": "No housing owned"})

        return jsonify({"success": True, "housing": housing.to_dict()})


@housing_bp.route("/api/housing/update", methods=["POST"])
@require_auth
def update_housing():
    """Update housing settings."""
    from database import db
    from models.housing import Housing

    data = request.get_json()
    char_id = data.get("character_id")
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        housing = session.query(Housing).filter_by(character_id=char_id).first()
        if not housing:
            raise NotFoundError("No housing found")

        if "name" in data:
            housing.name = data["name"]
        if "level" in data:
            housing.level = data["level"]
        if "portal_enabled" in data:
            housing.portal_enabled = data["portal_enabled"]

        session.flush()
        return jsonify({"success": True, "message": "Housing updated"})


@housing_bp.route("/api/housing/decorate", methods=["POST"])
@require_auth
def decorate_housing():
    """Add/remove decorations from housing."""
    from database import db
    from models.housing import Housing

    data = request.get_json()
    char_id = data.get("character_id")
    decoration = data.get("decoration")
    action = data.get("action", "add")

    if not char_id or not decoration:
        raise ValidationError("character_id and decoration are required")

    with db.session_context() as session:
        housing = session.query(Housing).filter_by(character_id=char_id).first()
        if not housing:
            raise NotFoundError("No housing found")

        if action == "add":
            housing.decorations.append(decoration)
        elif action == "remove":
            housing.decorations = [d for d in housing.decorations if d.get("item_id") != decoration.get("item_id")]

        session.flush()
        return jsonify({"success": True, "message": f"Decoration {action}ed"})


@housing_bp.route("/api/housing/portal", methods=["POST"])
@require_auth
def use_housing_portal():
    """Use housing portal to teleport home."""
    from database import db
    from models.housing import Housing
    from models.character import Character
    from utils.helpers import now_utc

    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        housing = session.query(Housing).filter_by(character_id=char_id).first()
        if not housing or not housing.portal_enabled:
            raise GameError("Housing portal not available")

        character = session.query(Character).get(char_id)
        if character:
            character.current_zone = housing.zone_id
            character.last_played = now_utc()

        housing.last_visited = now_utc()
        session.flush()

        return jsonify({"success": True, "message": "Teleported to housing"})
