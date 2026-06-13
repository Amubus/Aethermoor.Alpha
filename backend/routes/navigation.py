"""
Aethermoor - Navigation Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth
from utils.error_handler import ValidationError

navigation_bp = Blueprint("navigation", __name__)


@navigation_bp.route("/api/navigation/map", methods=["GET"])
@require_auth
def get_map():
    """Get the character's explored map."""
    from engine.navigation import navigation

    char_id = request.args.get("character_id", type=int)
    zone_id = request.args.get("zone_id")

    if not char_id:
        raise ValidationError("character_id is required")

    char_map = navigation.exploration_maps.get(char_id, {})
    zone_data = char_map.get("revealed_areas", {}).get(zone_id, []) if zone_id else char_map.get("revealed_areas", {})

    return jsonify({
        "success": True,
        "revealed_areas": zone_data,
        "total_explored": char_map.get("total_explored", 0),
    })


@navigation_bp.route("/api/navigation/waypoint", methods=["POST"])
@require_auth
def use_waypoint():
    """Fast travel to a waypoint."""
    from database import db
    from models.character import Character
    from engine.navigation import navigation

    data = request.get_json()
    char_id = data.get("character_id")
    waypoint_id = data.get("waypoint_id")

    if not char_id or not waypoint_id:
        raise ValidationError("character_id and waypoint_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        # In production, look up waypoint and calculate cost
        character.current_zone = data.get("target_zone", character.current_zone)
        session.flush()

        return jsonify({"success": True, "message": "Traveled to waypoint"})


@navigation_bp.route("/api/navigation/search", methods=["GET"])
@require_auth
def search_navigation():
    """Search for zones or waypoints."""
    from engine.navigation import navigation

    query = request.args.get("q", "")
    char_level = request.args.get("character_level", 1, type=int)

    if not query:
        raise ValidationError("Search query is required")

    results = navigation.search_zones(query, char_level)
    return jsonify({"success": True, "results": results})
