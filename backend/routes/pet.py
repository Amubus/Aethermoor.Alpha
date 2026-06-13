"""
Aethermoor - Pet Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.validators import validate_pet_name

pet_bp = Blueprint("pet", __name__)


@pet_bp.route("/api/pets/list", methods=["GET"])
@require_auth
def list_pets():
    """List character's pets."""
    from database import db
    from models.pet import Pet

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        pets = session.query(Pet).filter_by(character_id=char_id).all()
        return jsonify({
            "success": True,
            "pets": [p.to_dict() for p in pets],
        })


@pet_bp.route("/api/pets/summon", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def summon_pet():
    """Summon a pet."""
    from database import db
    from models.pet import Pet

    data = request.get_json()
    char_id = data.get("character_id")
    pet_id = data.get("pet_id")

    if not char_id or not pet_id:
        raise ValidationError("character_id and pet_id are required")

    with db.session_context() as session:
        pet = session.query(Pet).get(pet_id)
        if not pet:
            raise NotFoundError("Pet not found")

        if pet.character_id != char_id:
            raise ValidationError("Access denied")

        # Deactivate other pets
        session.query(Pet).filter_by(character_id=char_id, is_active=True).update(
            {"is_active": False}
        )

        pet.is_active = True
        session.flush()

        return jsonify({"success": True, "message": "Pet summoned"})


@pet_bp.route("/api/pets/dismiss", methods=["POST"])
@require_auth
def dismiss_pet():
    """Dismiss an active pet."""
    from database import db
    from models.pet import Pet

    data = request.get_json()
    char_id = data.get("character_id")
    pet_id = data.get("pet_id")

    if not char_id or not pet_id:
        raise ValidationError("character_id and pet_id are required")

    with db.session_context() as session:
        pet = session.query(Pet).get(pet_id)
        if not pet:
            raise NotFoundError("Pet not found")

        pet.is_active = False
        session.flush()

        return jsonify({"success": True, "message": "Pet dismissed"})


@pet_bp.route("/api/pets/feed", methods=["POST"])
@require_auth
def feed_pet():
    """Feed a pet to increase loyalty."""
    from database import db
    from models.pet import Pet
    from engine.pets import update_loyalty

    data = request.get_json()
    pet_id = data.get("pet_id")

    if not pet_id:
        raise ValidationError("pet_id is required")

    with db.session_context() as session:
        pet = session.query(Pet).get(pet_id)
        if not pet:
            raise NotFoundError("Pet not found")

        pet.loyalty = update_loyalty(pet.loyalty, "feed")
        session.flush()

        return jsonify({
            "success": True,
            "message": "Pet fed",
            "loyalty": pet.loyalty,
        })


@pet_bp.route("/api/pets/train", methods=["POST"])
@require_auth
def train_pet():
    """Train a pet to gain XP."""
    from database import db
    from models.pet import Pet

    data = request.get_json()
    pet_id = data.get("pet_id")
    xp_amount = data.get("xp_amount", 10)

    if not pet_id:
        raise ValidationError("pet_id is required")

    with db.session_context() as session:
        pet = session.query(Pet).get(pet_id)
        if not pet:
            raise NotFoundError("Pet not found")

        pet.xp += xp_amount
        xp_needed = pet.level * 100
        if pet.xp >= xp_needed:
            pet.xp -= xp_needed
            pet.level += 1

        session.flush()

        return jsonify({
            "success": True,
            "message": "Pet trained",
            "level": pet.level,
            "xp": pet.xp,
        })
