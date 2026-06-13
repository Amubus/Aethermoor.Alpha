"""
Aethermoor - Character Routes

Character creation, listing, viewing, saving, and deletion.
"""

from flask import Blueprint, request, jsonify, g
from utils.validators import validate_character_name
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from config import get_config
from engine.classes import get_class_data, are_classes_compatible, get_all_class_names, normalize_class_name

character_bp = Blueprint("character", __name__)


@character_bp.route("/api/character/create", methods=["POST"])
@require_auth
@rate_limit(key="character", limit=5, window=300)
def create_character():
    """Create a new character."""
    from database import db
    from models.user import User
    from models.character import Character

    data = request.get_json()
    if not data:
        raise ValidationError("Request body is required")

    name = data.get("name", "").strip()
    class_primary = normalize_class_name(data.get("class_primary", ""))
    class_secondary = normalize_class_name(data.get("class_secondary", "")) or None
    is_hardcore = data.get("is_hardcore", False)

    # Validate name
    valid, err = validate_character_name(name)
    if not valid:
        raise ValidationError(err)

    # Validate class
    if class_primary not in get_all_class_names():
        raise ValidationError(f"Invalid class: {class_primary}")

    # Validate dual-class compatibility
    if class_secondary:
        if class_secondary not in get_all_class_names():
            raise ValidationError(f"Invalid secondary class: {class_secondary}")
        if not are_classes_compatible(class_primary, class_secondary):
            raise ValidationError(f"{class_primary} and {class_secondary} cannot be dual-classed")

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        # Check character limit
        char_count = len(user.characters)
        max_chars = 8 if user.is_premium() else 4
        if char_count >= max_chars:
            raise ValidationError(f"Maximum {max_chars} characters per account")

        # Check name uniqueness
        existing = session.query(Character).filter_by(name=name).first()
        if existing:
            raise ValidationError("Character name already taken")

        # Get class starting stats
        class_data = get_class_data(class_primary)
        starting_stats = class_data["starting_stats"]

        # Calculate starting HP/Mana
        from engine.classes import calculate_hp, calculate_mana
        max_hp = calculate_hp(1, starting_stats["strength"], class_primary)
        max_mana = calculate_mana(1, starting_stats["intelligence"], class_primary)

        character = Character(
            user_id=user.id,
            name=name,
            class_primary=class_primary,
            class_secondary=class_secondary,
            level=1,
            hp=max_hp,
            max_hp=max_hp,
            mana=max_mana,
            max_mana=max_mana,
            strength=starting_stats["strength"],
            dexterity=starting_stats["dexterity"],
            intelligence=starting_stats["intelligence"],
            current_zone="tutorial",
            is_hardcore=is_hardcore,
        )
        session.add(character)
        session.flush()

        return jsonify({
            "success": True,
            "message": "Character created successfully",
            "character": character.to_dict(),
        }), 201


@character_bp.route("/api/character/list", methods=["GET"])
@require_auth
def list_characters():
    """List all characters for the current user."""
    from database import db
    from models.user import User

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        characters = [c.to_dict() for c in user.characters]

        return jsonify({
            "success": True,
            "characters": characters,
        })


@character_bp.route("/api/character/<int:char_id>", methods=["GET"])
@require_auth
def get_character(char_id):
    """Get character details."""
    from database import db
    from models.character import Character

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        return jsonify({
            "success": True,
            "character": character.to_dict(include_sensitive=True),
        })


@character_bp.route("/api/game/reputation", methods=["GET"])
@require_auth
def game_get_reputation():
    """Get character's faction reputations (aliased for GameAPI)."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    from database import db
    from models.character import Character
    from models.reputation import CharacterReputation, Faction

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        reps = session.query(CharacterReputation).filter_by(character_id=char_id).all()
        factions = session.query(Faction).all()

        faction_map = {f.id: f.to_dict() for f in factions}

        return jsonify({
            "success": True,
            "factions": [
                {**faction_map.get(r.faction_id, {}), **r.to_dict()}
                for r in reps
            ],
        })


@character_bp.route("/api/character/<int:char_id>/save", methods=["POST"])
@require_auth
def save_character(char_id):
    """Save character state."""
    from database import db
    from models.character import Character
    from models.transactions import TransactionLog
    from engine.crash_recovery import recover_save
    from utils.helpers import now_utc

    data = request.get_json() or {}

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        # Log transaction for crash recovery
        tx = TransactionLog.log_operation(
            session, "save", char_id,
            {"character_id": char_id, "data": data},
        )

        # Update character data
        if "position_x" in data:
            character.position_x = data["position_x"]
        if "position_y" in data:
            character.position_y = data["position_y"]
        if "current_zone" in data:
            character.current_zone = data["current_zone"]
        if "hp" in data:
            character.hp = data["hp"]
        if "mana" in data:
            character.mana = data["mana"]

        character.last_played = now_utc()
        character.last_save = now_utc()
        character.playtime_minutes = character.playtime_minutes + data.get("playtime_delta", 0)

        tx.mark_committed(session)

        return jsonify({"success": True, "message": "Character saved"})


@character_bp.route("/api/character/<int:char_id>", methods=["DELETE"])
@require_auth
def delete_character(char_id):
    """Delete a character (soft delete for hardcore, hard delete for normal)."""
    from database import db
    from models.character import Character

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        if character.is_hardcore:
            # Hardcore characters are marked dead, not deleted
            character.is_alive = False
            session.flush()
            return jsonify({"success": True, "message": "Hardcore character marked as deceased"})

        session.delete(character)
        return jsonify({"success": True, "message": "Character deleted"})
