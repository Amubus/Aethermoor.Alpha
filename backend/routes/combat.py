"""
Aethermoor - Combat Routes

Attack, skill execution, and combat resolution.
"""

import random
from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.helpers import calculate_damage, distance
from utils.broadcast import get_sid

combat_bp = Blueprint("combat", __name__)


def _broadcast_damage(char_id, monster_id, result, monster_x, monster_y):
    """Broadcast damage event to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    
    damage_data = {
        'targetId': monster_id,
        'amount': result.get('damage', 0),
        'type': result.get('damage_type', 'physical'),
        'x': monster_x,
        'y': monster_y,
        'isCrit': result.get('is_crit', False),
        'isBlocked': result.get('is_blocked', False),
        'isDodged': result.get('is_dodged', False),
        'remainingHP': result.get('remaining_hp', 0),
        'element': None
    }
    socketio.emit('damage', damage_data, room=sid)


def _broadcast_monster_death(char_id, monster_id):
    """Broadcast monster death event to player."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    socketio.emit('monster_death', {'monsterId': monster_id}, room=sid)


def _broadcast_xp_gain(char_id, xp_gained, level=None, level_up=False):
    """Broadcast XP gain and optionally level up to player."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    
    socketio.emit('xp_gain', {
        'amount': xp_gained,
        'level': level
    }, room=sid)
    
    if level_up:
        socketio.emit('level_up', {'level': level}, room=sid)


def _broadcast_loot_drop(char_id, drops, monster_id):
    """Broadcast loot drop event to player."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    
    socketio.emit('loot_drop', {
        'drops': drops,
        'monsterId': monster_id,
    }, room=sid)


@combat_bp.route("/api/combat/attack", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=30, window=60)
def attack():
    """Execute a basic attack."""
    from database import db
    from models.character import Character
    from models.monster import MonsterSpawn
    from engine.combat import resolve_attack, CombatState

    data = request.get_json()
    char_id = data.get("character_id")
    monster_id = data.get("monster_id")

    if not char_id or not monster_id:
        raise ValidationError("character_id and monster_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        monster = session.query(MonsterSpawn).get(monster_id)
        if not monster or not monster.is_alive:
            raise GameError("Monster not found or already dead")

        attacker = {
            "accuracy": character.strength * 5 + 100,
            "crit_chance": 5,
            "crit_multiplier": 1.5,
            "base_damage": character.strength * 2 + 10,
        }
        defender = {
            "evasion": monster.template.base_evasion if monster.template else 0,
            "armor": monster.template.base_armor if monster.template else 0,
            "block_chance": 0,
            "block_reduction": 0.5,
            "resistances": monster.template.resistances if monster.template else {},
        }

        result = resolve_attack(attacker, defender, attacker["base_damage"])

        monster_x = getattr(monster, 'x', 0)
        monster_y = getattr(monster, 'y', 0)

        if result["hit"]:
            monster.take_damage(session, result["damage"])
            result["remaining_hp"] = monster.current_hp

        session.flush()

        response = {
            "success": True,
            "result": result,
            "monster_hp": monster.current_hp,
            "monster_alive": monster.is_alive,
        }

        if result["hit"]:
            _broadcast_damage(char_id, monster_id, result, monster_x, monster_y)
            if not monster.is_alive:
                _broadcast_monster_death(char_id, monster_id)

        return jsonify(response)


@combat_bp.route("/api/combat/skill", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=30, window=60)
def use_skill():
    """Execute a skill attack."""
    from database import db
    from models.character import Character
    from models.monster import MonsterSpawn
    from engine.combat import resolve_skill, CombatState

    data = request.get_json()
    char_id = data.get("character_id")
    monster_id = data.get("monster_id")
    skill_name = data.get("skill_name")

    if not char_id or not monster_id or not skill_name:
        raise ValidationError("character_id, monster_id, and skill_name are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        monster = session.query(MonsterSpawn).get(monster_id)
        if not monster or not monster.is_alive:
            raise GameError("Monster not found or already dead")

        skill_data = {
            "name": skill_name,
            "damage_effectiveness": 1.5,
            "damage_type": "physical",
            "gem_class": "attack",
        }

        attacker = {
            "accuracy": character.strength * 5 + 100,
            "crit_chance": 5,
            "crit_multiplier": 1.5,
            "base_damage": character.strength * 2 + 10,
            "stat_modifiers": {},
        }
        defender = {
            "evasion": monster.template.base_evasion if monster.template else 0,
            "armor": monster.template.base_armor if monster.template else 0,
            "block_chance": 0,
            "block_reduction": 0.5,
            "resistances": monster.template.resistances if monster.template else {},
        }

        result = resolve_skill(attacker, defender, skill_data)

        monster_x = getattr(monster, 'x', 0)
        monster_y = getattr(monster, 'y', 0)

        if result["hit"]:
            monster.take_damage(session, result["damage"])
            result["remaining_hp"] = monster.current_hp

        session.flush()

        response = {
            "success": True,
            "result": result,
            "monster_hp": monster.current_hp,
            "monster_alive": monster.is_alive,
        }

        if result["hit"]:
            _broadcast_damage(char_id, monster_id, result, monster_x, monster_y)
            if not monster.is_alive:
                _broadcast_monster_death(char_id, monster_id)

        return jsonify(response)


@combat_bp.route("/api/combat/resolve", methods=["POST"])
@require_auth
def resolve_combat():
    """Resolve the full combat encounter. Call after monster is confirmed dead."""
    from database import db
    from models.character import Character
    from models.monster import MonsterSpawn
    from utils.helpers import calculate_xp_with_disparity
    from engine.economy import resolve_drop_table
    from engine.items import generate_item

    data = request.get_json()
    char_id = data.get("character_id")
    monster_id = data.get("monster_id")

    if not char_id or not monster_id:
        raise ValidationError("character_id and monster_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        monster = session.query(MonsterSpawn).get(monster_id)
        if not monster:
            raise NotFoundError("Monster not found")

        if monster.is_alive:
            raise GameError("Monster is still alive")

        xp, message = calculate_xp_with_disparity(character.level, monster.monster_level)

        level_up_occurred = False
        if xp > 0:
            xp_result = character.add_xp(session, xp)
            level_up_occurred = xp_result.get("level_up", False)

        drop_table = monster.drops or [
            {"type": "gold", "chance": 0.8, "min_amount": 5, "max_amount": 20},
            {"type": "currency", "chance": 0.1, "min_amount": 1, "max_amount": 1},
            {"type": "equipment", "chance": 0.3, "min_level": monster.monster_level - 2, "max_level": monster.monster_level + 2},
        ]

        drops = resolve_drop_table(drop_table)

        generated_drops = []
        for drop in drops:
            if drop["type"] == "gold":
                generated_drops.append({
                    "type": "gold",
                    "amount": drop["amount"],
                })
            elif drop["type"] == "currency":
                generated_drops.append({
                    "type": "currency",
                    "currency_id": drop.get("currency_id", "chaos_orb"),
                    "quantity": drop.get("quantity", 1),
                })
            elif drop["type"] == "equipment":
                item = generate_item(
                    base_type=random.choice(["longsword", "plate_chest", "leather_boots", "iron_helmet", "oak_shield"]),
                    item_level=random.randint(drop["min_level"], drop["max_level"]),
                )
                generated_drops.append({
                    "type": "item",
                    "item": item,
                })

        session.flush()

        response = {
            "success": True,
            "xp_gained": xp,
            "message": message,
            "level_up": level_up_occurred,
            "new_level": character.level,
            "drops": generated_drops,
        }

        if xp > 0:
            _broadcast_xp_gain(char_id, xp, character.level, level_up_occurred)

        if generated_drops:
            _broadcast_loot_drop(char_id, generated_drops, monster_id)

        return jsonify(response)
