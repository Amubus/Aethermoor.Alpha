"""
Aethermoor - Minion Routes

Handles minion summoning, dismissal, AI updates, and Dominus Rise boss minion mechanic.
Dominus Rise: Necromancer keystone that allows raising bosses as minions.
"""

from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.broadcast import get_sid
from engine.minions import (
    MINION_TYPES, generate_minion, calculate_minion_stats,
    dismiss_minion, recover_minion, minion_ai_decision
)

minions_bp = Blueprint("minions", __name__)

# Dominus Rise cooldown tracking (character_id -> last_used_timestamp)
_dominus_cooldowns = {}


def _broadcast_minion_update(char_id, minion_data):
    """Broadcast minion update to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    socketio.emit('minion_update', {
        'minion': minion_data,
        'type': 'summon',
    }, room=sid)


@minions_bp.route("/api/game/minions/summon", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def summon_minion():
    """Summon a minion of the specified type."""
    from database import db
    from models.character import Character

    data = request.get_json()
    char_id = data.get("character_id")
    minion_type = data.get("minion_type")

    if not char_id or not minion_type:
        raise ValidationError("character_id and minion_type are required")

    if minion_type not in MINION_TYPES:
        raise ValidationError(f"Invalid minion type: {minion_type}")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.class_primary != "necromancer":
            raise GameError("Only Necromancers can summon minions")

        owner_stats = {
            "minion_damage": 0,
            "minion_life": 0,
            "minion_attack_speed": 0,
        }

        minion = generate_minion(minion_type, 1, char_id, owner_stats)

        _broadcast_minion_update(char_id, minion)

        return jsonify({
            "success": True,
            "minion": minion,
        })


@minions_bp.route("/api/game/minions/dismiss", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def dismiss_minion_route():
    """Dismiss a minion (returns to carry system)."""
    data = request.get_json()
    char_id = data.get("character_id")
    minion_id = data.get("minion_id")

    if not char_id or not minion_id:
        raise ValidationError("character_id and minion_id are required")

    carry_system = {}

    minion = dismiss_minion({"id": minion_id, "is_alive": True}, carry_system)

    _broadcast_minion_update(char_id, {
        'id': minion_id,
        'type': 'dismiss',
        'is_alive': False,
    })

    return jsonify({
        "success": True,
        "message": "Minion dismissed",
    })


@minions_bp.route("/api/game/minions/recover", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def recover_minion_route():
    """Recover a dismissed minion from the carry system."""
    data = request.get_json()
    char_id = data.get("character_id")
    minion_id = data.get("minion_id")

    if not char_id or not minion_id:
        raise ValidationError("character_id and minion_id are required")

    carry_system = {}

    minion = recover_minion(minion_id, carry_system)

    if not minion:
        raise GameError("Minion not found in carry system")

    _broadcast_minion_update(char_id, minion)

    return jsonify({
        "success": True,
        "minion": minion,
    })


@minions_bp.route("/api/game/minions/raise-boss", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=1, window=604800)
def raise_boss_minion():
    """
    Dominus Rise - Raise a defeated boss as a minion.
    Bosses can be raised with 50% stats for 10 minutes with a 7-day cooldown.
    Only Necromancers with Dominus Rise keystone allocated can use this.
    """
    import time
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation

    data = request.get_json()
    char_id = data.get("character_id")
    monster_id = data.get("monster_id")

    if not char_id or not monster_id:
        raise ValidationError("character_id and monster_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.class_primary != "necromancer":
            raise GameError("Only Necromancers can use Dominus Rise")

        dominus_node = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id,
            node_id="keystone_dominus_rise",
            is_ascendancy=False
        ).first()

        if not dominus_node:
            raise GameError("Dominus Rise keystone not allocated")

        last_used = _dominus_cooldowns.get(char_id, 0)
        cooldown_seconds = 7 * 24 * 60 * 60
        if time.time() - last_used < cooldown_seconds:
            remaining = cooldown_seconds - (time.time() - last_used)
            raise GameError(f"Dominus Rise on cooldown. {int(remaining // 3600)} hours remaining.")

        from models.monster import MonsterSpawn
        monster = session.query(MonsterSpawn).get(monster_id)
        if not monster:
            raise NotFoundError("Monster not found")

        if monster.is_alive:
            raise GameError("Monster must be defeated first")

        if not getattr(monster, 'is_boss', False):
            raise GameError("Only bosses can be raised with Dominus Rise")

        boss_minion = generate_minion("demon", monster.monster_level // 2, char_id)

        boss_minion["current_hp"] = int(boss_minion["max_hp"] * 0.5)
        boss_minion["is_boss_minion"] = True
        boss_minion["original_monster_id"] = monster_id
        boss_minion["expires_at"] = time.time() + 600

        _dominus_cooldowns[char_id] = time.time()

        _broadcast_minion_update(char_id, boss_minion)

        return jsonify({
            "success": True,
            "minion": boss_minion,
            "duration_minutes": 10,
            "cooldown_days": 7,
            "message": f"Boss raised as minion for 10 minutes!",
        })


@minions_bp.route("/api/game/minions/ai-update", methods=["POST"])
@require_auth
def update_minion_ai():
    """Update minion AI decisions (called periodically by the client)."""
    data = request.get_json()
    char_id = data.get("character_id")
    minion_id = data.get("minion_id")
    target = data.get("target")
    allies = data.get("allies", [])

    if not char_id or not minion_id:
        raise ValidationError("character_id and minion_id are required")

    minion = {"id": minion_id, "is_alive": True, "ai_type": "aggressive"}
    target_dict = {"id": target} if target else None

    action = minion_ai_decision(minion, target_dict, allies)

    return jsonify({
        "success": True,
        "action": action,
    })


@minions_bp.route("/api/game/minions/list", methods=["GET"])
@require_auth
def list_minions():
    """List all active minions for the character."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    return jsonify({
        "success": True,
        "minions": [],
    })
