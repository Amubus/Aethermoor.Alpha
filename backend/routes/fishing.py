"""
Aethermoor - Fishing Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError

fishing_bp = Blueprint("fishing", __name__)


@fishing_bp.route("/api/fishing/cast", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def cast_line():
    """Cast fishing line at a spot."""
    from database import db
    from models.fishing import FishingSpot
    from models.gathering import Proficiency

    data = request.get_json()
    char_id = data.get("character_id")
    spot_id = data.get("spot_id")

    if not char_id or not spot_id:
        raise ValidationError("character_id and spot_id are required")

    with db.session_context() as session:
        spot = session.query(FishingSpot).get(spot_id)
        if not spot or not spot.is_active:
            raise NotFoundError("Fishing spot not found")

        prof = session.query(Proficiency).filter_by(
            character_id=char_id, proficiency_type="fishing"
        ).first()
        prof_level = prof.level if prof else 0

        if prof_level < spot.required_proficiency:
            raise GameError(f"Requires fishing level {spot.required_proficiency}")

        return jsonify({
            "success": True,
            "message": "Line cast! Waiting for a bite...",
            "spot": spot.to_dict(),
        })


@fishing_bp.route("/api/fishing/reel", methods=["POST"])
@require_auth
def reel_in():
    """Reel in a fish."""
    from database import db
    from models.fishing import FishingSpot, FishCatch
    from models.gathering import Proficiency
    import random

    data = request.get_json()
    char_id = data.get("character_id")
    spot_id = data.get("spot_id")

    if not char_id or not spot_id:
        raise ValidationError("character_id and spot_id are required")

    with db.session_context() as session:
        spot = session.query(FishingSpot).get(spot_id)
        if not spot:
            raise NotFoundError("Fishing spot not found")

        prof = session.query(Proficiency).filter_by(
            character_id=char_id, proficiency_type="fishing"
        ).first()
        if not prof:
            prof = Proficiency(character_id=char_id, proficiency_type="fishing")
            session.add(prof)

        # Determine catch
        fish_types = spot.fish_types
        if not fish_types:
            raise GameError("No fish at this spot")

        caught = random.choice(fish_types)
        catch = FishCatch(
            character_id=char_id,
            fish_type=caught.get("type", "fish"),
            fish_name=caught.get("type", "fish").replace("_", " ").title(),
            rarity=caught.get("rarity", "common"),
            fishing_spot_id=spot_id,
        )
        session.add(catch)
        prof.add_xp(session, 15)

        session.flush()

        return jsonify({
            "success": True,
            "message": f"Caught a {catch.fish_name}!",
            "catch": catch.to_dict(),
            "proficiency_level": prof.level,
        })


@fishing_bp.route("/api/fishing/spots", methods=["GET"])
def get_fishing_spots():
    """Get available fishing spots."""
    from database import db
    from models.fishing import FishingSpot

    zone_id = request.args.get("zone_id")

    with db.session_context() as session:
        query = session.query(FishingSpot).filter_by(is_active=True)
        if zone_id:
            query = query.filter_by(zone_id=zone_id)

        spots = query.all()
        return jsonify({
            "success": True,
            "spots": [s.to_dict() for s in spots],
        })
