"""
Aethermoor - World Routes

Zone loading, movement, interaction, chest auto-open.
"""

from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.helpers import distance
from utils.broadcast import get_sid
from config import get_config

world_bp = Blueprint("world", __name__)


def _broadcast_zone_change(char_id, zone_data, debuff, map_data, npcs, monsters):
    """Broadcast zone change event to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    
    socketio.emit('zone_change', {
        'zone': zone_data,
        'debuff': debuff,
        'map': map_data,
        'npcs': npcs,
        'monsters': monsters,
    }, room=sid)


@world_bp.route("/api/world/zone/load", methods=["POST"])
@require_auth
@rate_limit(key="world", limit=30, window=60)
def load_zone():
    """Load a zone for the character."""
    from database import db
    from models.character import Character
    from engine.leveling import check_zone_access, get_zone_debuff
    from engine.procedural import generate_map
    from engine.navigation import navigation
    import json
    import os

    data = request.get_json()
    zone_id = data.get("zone_id", "").strip()
    char_id = data.get("character_id")

    if not zone_id:
        raise ValidationError("Zone ID is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        can_access, msg = check_zone_access(zone_id, character.level)
        if not can_access:
            raise GameError(msg)

        instance_id = data.get("instance_id", 0)
        zone_map = generate_map(zone_id, instance_id)

        debuff = get_zone_debuff(zone_id, character.level)

        npcs = []
        npc_file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), f'world_data/npcs/{zone_id}.json')
        if os.path.exists(npc_file):
            try:
                with open(npc_file, 'r') as f:
                    npc_data = json.load(f)
                    npcs = npc_data.get('npcs', [])
            except Exception:
                pass

        monsters = []
        monster_themes = {
            'coastal': 'ocean',
            'whispering_woods': 'forest',
            'crossroads': 'town',
            'murkmire_fen': 'swamp',
            'sunscorched_wastes': 'desert',
            'ironpeak_mountains': 'mountain',
            'crypts_of_sorrow': 'undead',
            'abyssal_gates': 'demonic',
            'drowned_coast': 'ocean',
            'arcane_sanctum': 'arcane',
            'the_void': 'void',
            'eternal_labyrinth': 'labyrinth',
        }
        theme = monster_themes.get(zone_id, 'forest')
        monster_file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), f'world_data/monsters/{theme}.json')
        if os.path.exists(monster_file):
            try:
                with open(monster_file, 'r') as f:
                    monster_data = json.load(f)
                    monsters = monster_data.get('monsters', [])[:10]
            except Exception:
                pass

        zone_data = {
            'zone_id': zone_id,
            'seed': zone_map['seed'],
            'rooms': len(zone_map['rooms']),
            'spawn': zone_map['spawn'],
            'exit': zone_map['exit'],
        }

        _broadcast_zone_change(char_id, zone_data, debuff, zone_map, npcs, monsters)

        return jsonify({
            "success": True,
            "zone": zone_data,
            "debuff": debuff,
            "map": zone_map,
            "npcs": npcs,
            "monsters": monsters,
        })


@world_bp.route("/api/world/move", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=30, window=60)
def move():
    """Move character to a new position."""
    from database import db
    from models.character import Character
    from config import get_config

    data = request.get_json()
    char_id = data.get("character_id")
    new_x = data.get("position_x")
    new_y = data.get("position_y")

    if char_id is None or new_x is None or new_y is None:
        raise ValidationError("character_id, position_x, and position_y are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        # Validate movement speed (anti-cheat)
        dist = distance(character.position_x, character.position_y, new_x, new_y)
        max_dist = get_config().MAX_MOVEMENT_SPEED_TILES_PER_SECOND * data.get("delta_time", 1)
        tolerance = get_config().MOVEMENT_VALIDATION_TOLERANCE

        if dist > max_dist + tolerance:
            raise GameError("Movement too fast - possible cheating detected")

        character.position_x = new_x
        character.position_y = new_y
        session.flush()

        return jsonify({
            "success": True,
            "position": {"x": new_x, "y": new_y},
        })


@world_bp.route("/api/world/interact", methods=["POST"])
@require_auth
def interact():
    """Interact with a world entity (NPC, chest, node, etc.)."""
    from database import db
    from models.character import Character

    data = request.get_json()
    char_id = data.get("character_id")
    entity_type = data.get("entity_type", "").strip()
    entity_id = data.get("entity_id")

    if not entity_type or not entity_id:
        raise ValidationError("entity_type and entity_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        # Handle different interaction types
        if entity_type == "npc":
            return jsonify({"success": True, "type": "npc", "entity_id": entity_id})
        elif entity_type == "chest":
            return jsonify({"success": True, "type": "chest", "entity_id": entity_id})
        elif entity_type == "gathering_node":
            return jsonify({"success": True, "type": "gathering_node", "entity_id": entity_id})
        else:
            raise GameError(f"Unknown interaction type: {entity_type}")


@world_bp.route("/api/world/chest/auto-open", methods=["POST"])
@require_auth
def auto_open_chest():
    """Auto-open a chest when character is in range."""
    from database import db
    from models.character import Character
    from utils.helpers import distance

    data = request.get_json()
    char_id = data.get("character_id")
    chest_x = data.get("chest_x")
    chest_y = data.get("chest_y")

    if char_id is None or chest_x is None or chest_y is None:
        raise ValidationError("character_id, chest_x, and chest_y are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        # Check range
        dist = distance(character.position_x, character.position_y, chest_x, chest_y)
        if dist > 3.0:
            raise GameError("Too far from chest")

        # Generate loot
        from engine.economy import resolve_drop_table
        from engine.items import generate_item

        drop_table = [
            {"type": "gold", "chance": 1.0, "min_amount": 10, "max_amount": 50},
            {"type": "equipment", "chance": 0.5, "min_level": character.level - 2, "max_level": character.level + 2},
        ]

        drops = resolve_drop_table(drop_table)

        return jsonify({
            "success": True,
            "drops": drops,
        })
