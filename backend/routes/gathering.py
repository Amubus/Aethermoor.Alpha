"""
Aethermoor - Gathering Routes

Harvest, mine, and proficiency viewing.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError

gathering_bp = Blueprint("gathering", __name__)


@gathering_bp.route("/api/game/proficiencies", methods=["GET"])
@require_auth
def game_get_proficiency():
    """Get character's gathering proficiencies (aliased for GameAPI)."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    from database import db
    from models.gathering import Proficiency

    with db.session_context() as session:
        proficiencies = session.query(Proficiency).filter_by(character_id=char_id).all()

        return jsonify({
            "success": True,
            "proficiencies": [p.to_dict() for p in proficiencies],
        })


@gathering_bp.route("/api/gathering/harvest", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=20, window=60)
def harvest():
    """Harvest a gathering node (herbs, wood, etc.)."""
    from database import db
    from models.character import Character
    from models.gathering import GatheringNode, Proficiency
    from engine.gathering import calculate_gathering_yield, calculate_gathering_xp, check_gathering_success

    data = request.get_json()
    char_id = data.get("character_id")
    node_id = data.get("node_id")

    if not char_id or not node_id:
        raise ValidationError("character_id and node_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        node = session.query(GatheringNode).get(node_id)
        if not node:
            raise NotFoundError("Node not found")

        if node.is_depleted:
            raise GameError("Node is depleted")

        # Get proficiency
        prof = session.query(Proficiency).filter_by(
            character_id=char_id, proficiency_type="herbalism"
        ).first()
        if not prof:
            prof = Proficiency(character_id=char_id, proficiency_type="herbalism")
            session.add(prof)

        # Check success
        success, msg = check_gathering_success(prof.level, node.min_proficiency)
        if not success:
            raise GameError(msg)

        # Calculate yield
        yields = calculate_gathering_yield(node.to_dict(), prof.level)
        xp = calculate_gathering_xp(node.to_dict(), prof.level, any(y.get("is_rare_find") for y in yields))

        # Deplete node
        node.deplete(session)

        # Add XP
        is_rare = any(y.get("is_rare_find") for y in yields)
        prof.add_xp(session, xp, is_rare=is_rare)

        session.flush()

        return jsonify({
            "success": True,
            "message": msg,
            "yields": yields,
            "xp_gained": xp,
            "proficiency_level": prof.level,
        })


@gathering_bp.route("/api/gathering/mine", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=20, window=60)
def mine():
    """Mine a mineral node."""
    from database import db
    from models.character import Character
    from models.gathering import GatheringNode, Proficiency
    from engine.gathering import calculate_gathering_yield, calculate_gathering_xp, check_gathering_success

    data = request.get_json()
    char_id = data.get("character_id")
    node_id = data.get("node_id")

    if not char_id or not node_id:
        raise ValidationError("character_id and node_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        node = session.query(GatheringNode).get(node_id)
        if not node:
            raise NotFoundError("Node not found")

        if node.is_depleted:
            raise GameError("Node is depleted")

        prof = session.query(Proficiency).filter_by(
            character_id=char_id, proficiency_type="mining"
        ).first()
        if not prof:
            prof = Proficiency(character_id=char_id, proficiency_type="mining")
            session.add(prof)

        success, msg = check_gathering_success(prof.level, node.min_proficiency)
        if not success:
            raise GameError(msg)

        yields = calculate_gathering_yield(node.to_dict(), prof.level)
        xp = calculate_gathering_xp(node.to_dict(), prof.level)

        node.deplete(session)
        is_rare = any(y.get("is_rare_find") for y in yields)
        prof.add_xp(session, xp, is_rare=is_rare)

        session.flush()

        return jsonify({
            "success": True,
            "message": msg,
            "yields": yields,
            "xp_gained": xp,
            "proficiency_level": prof.level,
        })


@gathering_bp.route("/api/gathering/proficiency", methods=["GET"])
@require_auth
def get_proficiency():
    """Get character's gathering proficiencies."""
    from database import db
    from models.gathering import Proficiency

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        proficiencies = session.query(Proficiency).filter_by(character_id=char_id).all()

        return jsonify({
            "success": True,
            "proficiencies": [p.to_dict() for p in proficiencies],
        })
