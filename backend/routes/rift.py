"""
Aethermoor - Endless Rift Routes

100-floor procedural dungeon with scaling difficulty.
The Endless Rift provides endgame progression beyond level 50.
"""

from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.broadcast import get_sid

rift_bp = Blueprint("rift", __name__)

# Track active rift sessions (character_id -> rift_state)
_active_rifts = {}


def _broadcast_rift_update(char_id, rift_data):
    """Broadcast rift event to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    socketio.emit('rift_update', rift_data, room=sid)


@rift_bp.route("/api/game/rift/start", methods=["POST"])
@require_auth
@rate_limit(key="rift", limit=3, window=3600)
def start_rift():
    """Start an endless rift run."""
    import random
    from database import db
    from models.character import Character
    from engine.procedural import generate_map

    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.level < 50:
            raise GameError("Must be level 50+ to enter the Endless Rift")

        if char_id in _active_rifts:
            raise GameError("Already in an active rift")

        rift_seed = random.randint(1, 999999)
        rift_map = generate_map("endless_rift", rift_seed)

        _active_rifts[char_id] = {
            "floor": 1,
            "seed": rift_seed,
            "zone_id": "endless_rift",
            "start_time": None,
            "monsters_killed": 0,
            "boss_kills": 0,
        }

        _broadcast_rift_update(char_id, {
            "type": "start",
            "floor": 1,
            "map": rift_map,
        })

        return jsonify({
            "success": True,
            "floor": 1,
            "map": rift_map,
            "message": "Endless Rift started! Floor 1.",
        })


@rift_bp.route("/api/game/rift/advance", methods=["POST"])
@require_auth
@rate_limit(key="rift", limit=60, window=60)
def advance_rift_floor():
    """Advance to the next rift floor."""
    import random
    from database import db
    from models.character import Character
    from engine.procedural import generate_map
    from engine.economy import resolve_drop_table
    from engine.items import generate_item

    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    if char_id not in _active_rifts:
        raise GameError("No active rift session")

    rift = _active_rifts[char_id]
    rift["floor"] += 1
    rift["monsters_killed"] = 0

    difficulty_mult = 1 + (rift["floor"] * 0.1)

    rift_seed = rift["seed"] + rift["floor"]
    rift_map = generate_map("endless_rift", rift_seed)

    drop_table = [
        {"type": "gold", "chance": 1.0, "min_amount": 20 * rift["floor"], "max_amount": 50 * rift["floor"]},
        {"type": "currency", "chance": 0.3 * difficulty_mult, "min_amount": 1, "max_amount": 1},
        {"type": "equipment", "chance": 0.5 * difficulty_mult, "min_level": 50 + rift["floor"], "max_level": 55 + rift["floor"]},
    ]
    drops = resolve_drop_table(drop_table)

    generated_drops = []
    for drop in drops:
        if drop["type"] == "gold":
            generated_drops.append({"type": "gold", "amount": drop["amount"]})
        elif drop["type"] == "currency":
            generated_drops.append({"type": "currency", "currency_id": drop.get("currency_id", "chaos_orb"), "quantity": drop.get("quantity", 1)})
        elif drop["type"] == "equipment":
            item = generate_item(
                base_type=random.choice(["longsword", "plate_chest", "leather_boots", "iron_helmet", "oak_shield"]),
                item_level=random.randint(drop["min_level"], drop["max_level"]),
            )
            generated_drops.append({"type": "item", "item": item})

    _broadcast_rift_update(char_id, {
        "type": "advance",
        "floor": rift["floor"],
        "map": rift_map,
        "drops": generated_drops,
        "difficulty_mult": difficulty_mult,
    })

    return jsonify({
        "success": True,
        "floor": rift["floor"],
        "map": rift_map,
        "drops": generated_drops,
        "difficulty_mult": difficulty_mult,
    })


@rift_bp.route("/api/game/rift/abandon", methods=["POST"])
@require_auth
def abandon_rift():
    """Abandon the current rift run."""
    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    if char_id not in _active_rifts:
        raise GameError("No active rift session")

    rift = _active_rifts[char_id]
    del _active_rifts[char_id]

    _broadcast_rift_update(char_id, {
        "type": "abandon",
        "floors_cleared": rift["floor"] - 1,
    })

    return jsonify({
        "success": True,
        "message": "Rift abandoned",
        "floors_cleared": rift["floor"] - 1,
    })


@rift_bp.route("/api/game/rift/status", methods=["GET"])
@require_auth
def rift_status():
    """Get the current rift status for a character."""
    char_id = request.args.get("character_id", type=int)

    if not char_id:
        raise ValidationError("character_id is required")

    if char_id not in _active_rifts:
        return jsonify({
            "success": True,
            "active": False,
        })

    rift = _active_rifts[char_id]
    return jsonify({
        "success": True,
        "active": True,
        "floor": rift["floor"],
        "monsters_killed": rift["monsters_killed"],
        "boss_kills": rift["boss_kills"],
    })
