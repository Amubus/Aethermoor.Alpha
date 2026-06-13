"""
Aethermoor - Skill Tree Routes

Handles passive tree allocation, respec, jewel sockets, and skill gems.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from config import get_config
import json
import os

skills_bp = Blueprint("skills", __name__)

SKILLS_DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "world_data", "skills")
PASSIVE_TREE_PATH = os.path.join(SKILLS_DATA_PATH, "passive_tree.json")
JEWELS_PATH = os.path.join(SKILLS_DATA_PATH, "jewels.json")
CLASS_DEFS_PATH = os.path.join(SKILLS_DATA_PATH, "class_definitions.json")

_cached_tree = None
_cached_jewels = None
_cached_class_defs = None


# ---- joinGame endpoint ----

@skills_bp.route("/api/game/join", methods=["POST"])
@require_auth
def join_game():
    """Load full game state for a character (skills, inventory, quests, etc.)."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation
    from models.inventory import Inventory, Equipment
    from models.quest import Quest, QuestProgress

    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        allocations = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, is_ascendancy=False
        ).all()
        asc_allocations = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, is_ascendancy=True
        ).all()

        inv_items = session.query(Inventory).filter_by(
            character_id=char_id, slot_type="inventory"
        ).all()
        equipped = session.query(Equipment).filter_by(character_id=char_id).all()

        quests = session.query(Quest).filter_by(character_id=char_id).all()
        quest_progress = session.query(QuestProgress).filter_by(character_id=char_id).all()

        jewel_sockets = {}
        for node_id in [a.node_id for a in allocations if "_jewel_" in a.node_id or "jewel_socket" in a.node_id]:
            j = session.query(Inventory).filter_by(
                character_id=char_id, slot_type="jewel_socket", metadata=node_id
            ).first()
            if j:
                jewel_sockets[node_id] = j.to_dict()

        return jsonify({
            "success": True,
            "worldState": {
                "zone": character.current_zone,
                "position": {"x": character.position_x, "y": character.position_y},
            },
            "playerData": character.to_dict(include_sensitive=True),
            "skills": {
                "skill_points": character.skill_points,
                "ascendancy_points": character.ascendancy_points,
                "allocated_nodes": [a.node_id for a in allocations],
                "ascendancy_allocations": [a.node_id for a in asc_allocations],
                "inserted_jewels": [
                    {"socket_node_id": node_id, "jewel_data": jewel_sockets[node_id]}
                    for node_id in jewel_sockets
                ],
            },
            "inventory": {
                "items": [i.to_dict() for i in inv_items],
                "equipment": {e.slot_name: e.to_dict() for e in equipped},
            },
            "quests": {
                "active": [q.to_dict() for q in quests if q.status == "active"],
                "completed": [q.to_dict() for q in quests if q.status == "completed"],
            },
        })


def _load_passive_tree():
    global _cached_tree
    if _cached_tree is None:
        with open(PASSIVE_TREE_PATH, "r") as f:
            _cached_tree = json.load(f)
    return _cached_tree


def _load_jewels():
    global _cached_jewels
    if _cached_jewels is None:
        with open(JEWELS_PATH, "r") as f:
            _cached_jewels = json.load(f)
    return _cached_jewels


def _load_class_defs():
    global _cached_class_defs
    if _cached_class_defs is None:
        with open(CLASS_DEFS_PATH, "r") as f:
            _cached_class_defs = json.load(f)
    return _cached_class_defs


def _bfs_reachable(tree, start_node_id, allocated_ids):
    node_map = {n["id"]: i for i, n in enumerate(tree["nodes"])}
    adj = {n["id"]: [] for n in tree["nodes"]}
    for a, b in tree["connections"]:
        for nid, idx in node_map.items():
            if idx == a:
                adj[nid].append(next((n["id"] for n in tree["nodes"] if tree["nodes"].index(n) == b), None))
            if idx == b:
                adj[nid].append(next((n["id"] for n in tree["nodes"] if tree["nodes"].index(n) == a), None))
    reachable = set()
    queue = [start_node_id]
    alloc_set = set(allocated_ids)
    while queue:
        current = queue.pop(0)
        if current in reachable:
            continue
        reachable.add(current)
        for neighbor in adj.get(current, []):
            if neighbor and neighbor not in alloc_set and neighbor not in reachable:
                queue.append(neighbor)
    return reachable


@skills_bp.route("/api/game/skills/tree-data", methods=["GET"])
@require_auth
def get_tree_data():
    """Return the passive tree definition (nodes, connections)."""
    tree = _load_passive_tree()
    return jsonify({
        "success": True,
        "version": tree.get("version"),
        "nodes": tree["nodes"],
        "connections": tree["connections"],
        "classes": tree.get("classes", {}),
        "total_nodes": tree.get("total_nodes", 0),
    })


@skills_bp.route("/api/game/skills", methods=["GET"])
@require_auth
def get_skills():
    """Get player's skill tree state: allocated nodes, skill points, jewel sockets."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        allocations = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, is_ascendancy=False
        ).all()

        allocated_node_ids = [a.node_id for a in allocations]
        skill_points = character.skill_points

        return jsonify({
            "success": True,
            "skill_points": skill_points,
            "allocated_nodes": allocated_node_ids,
            "ascendancy_points": character.ascendancy_points,
            "ascendancy_allocations": [
                a.node_id for a in session.query(CharacterPassiveAllocation).filter_by(
                    character_id=char_id, is_ascendancy=True
                ).all()
            ],
            "class_primary": character.class_primary,
            "class_secondary": character.class_secondary,
            "inserted_jewels": _get_inserted_jewels(session, char_id),
        })


def _get_inserted_jewels(session, char_id):
    from models.skill import CharacterPassiveAllocation
    from models.inventory import Inventory

    allocations = session.query(CharacterPassiveAllocation).filter_by(
        character_id=char_id, is_ascendancy=False
    ).all()

    jewel_socket_node_ids = [a.node_id for a in allocations if "_jewel_" in a.node_id or "jewel_socket" in a.node_id]

    jewels = []
    for node_id in jewel_socket_node_ids:
        inv_jewel = session.query(Inventory).filter_by(
            character_id=char_id, slot_type="jewel_socket", metadata=node_id
        ).first()
        if inv_jewel:
            jewels.append({
                "socket_node_id": node_id,
                "jewel_id": inv_jewel.id,
                "jewel_data": inv_jewel.to_dict()
            })

    return jewels


@skills_bp.route("/api/game/skills/allocate", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=60, window=60)
def allocate_skill():
    """Allocate a passive node."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation

    data = request.get_json()
    char_id = data.get("character_id")
    node_id = data.get("node_id")

    if not char_id or not node_id:
        raise ValidationError("character_id and node_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        existing = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, node_id=node_id
        ).first()
        if existing:
            raise ValidationError("Node already allocated")

        if character.skill_points <= 0:
            raise ValidationError("No skill points remaining")

        tree = _load_passive_tree()
        class_name = character.class_primary
        start_node = _get_start_node(tree, class_name)
        if not start_node:
            raise GameError("Invalid character class")

        allocated_ids = [
            a.node_id for a in session.query(CharacterPassiveAllocation).filter_by(
                character_id=char_id, is_ascendancy=False
            ).all()
        ]

        reachable = _bfs_reachable(tree, start_node, allocated_ids)
        if node_id not in reachable:
            raise ValidationError("Node is not reachable from start")

        node_map = {n["id"]: n for n in tree["nodes"]}
        node = node_map.get(node_id)
        if not node:
            raise NotFoundError("Node not found in tree")

        if node.get("class_only") and node["class_only"] != class_name:
            if character.class_secondary and node["class_only"] != character.class_secondary:
                raise ValidationError("Node belongs to a different class")

        allocation = CharacterPassiveAllocation(
            character_id=char_id,
            node_id=node_id,
            is_ascendancy=False
        )
        session.add(allocation)
        character.skill_points -= 1

        session.commit()

        new_allocated_ids = allocated_ids + [node_id]
        stats = _aggregate_stats(tree, new_allocated_ids)

        return jsonify({
            "success": True,
            "skill_points": character.skill_points,
            "stats": stats,
            "allocated_nodes": new_allocated_ids,
        })


@skills_bp.route("/api/game/skills/respec", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=5, window=3600)
def respec_skills():
    """Full respec: refund all non-ascendancy passive allocations."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation

    data = request.get_json()
    char_id = data.get("character_id")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        allocations = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, is_ascendancy=False
        ).all()

        refund_count = len(allocations)

        for a in allocations:
            session.delete(a)

        character.skill_points += refund_count
        session.commit()

        return jsonify({
            "success": True,
            "skill_points": character.skill_points,
            "refunded": refund_count,
            "allocated_nodes": [],
        })


@skills_bp.route("/api/game/skills/partial-respec", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=10, window=3600)
def partial_respec():
    """Partial respec: refund specific nodes."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation

    data = request.get_json()
    char_id = data.get("character_id")
    node_ids = data.get("node_ids", [])

    if not char_id or not node_ids:
        raise ValidationError("character_id and node_ids are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        refunded = 0
        for node_id in node_ids:
            alloc = session.query(CharacterPassiveAllocation).filter_by(
                character_id=char_id, node_id=node_id, is_ascendancy=False
            ).first()
            if alloc:
                session.delete(alloc)
                refunded += 1

        character.skill_points += refunded
        session.commit()

        return jsonify({
            "success": True,
            "skill_points": character.skill_points,
            "refunded": refunded,
        })


@skills_bp.route("/api/game/skills/insert-jewel", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=30, window=60)
def insert_jewel():
    """Insert a jewel into a socket node."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation
    from models.inventory import Inventory

    data = request.get_json()
    char_id = data.get("character_id")
    socket_node_id = data.get("socket_node_id")
    jewel_id = data.get("jewel_id")

    if not char_id or not socket_node_id or not jewel_id:
        raise ValidationError("character_id, socket_node_id, and jewel_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        socket_alloc = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, node_id=socket_node_id, is_ascendancy=False
        ).first()
        if not socket_alloc:
            raise ValidationError("Socket node not allocated to character")

        tree = _load_passive_tree()
        node_map = {n["id"]: n for n in tree["nodes"]}
        socket_node = node_map.get(socket_node_id)
        if not socket_node or not socket_node.get("is_jewel_socket"):
            raise ValidationError("Node is not a jewel socket")

        existing_jewel = session.query(Inventory).filter_by(
            character_id=char_id, slot_type="jewel_socket", metadata=socket_node_id
        ).first()
        if existing_jewel:
            raise ValidationError("Socket already has a jewel")

        jewel_item = session.query(Inventory).filter_by(
            id=jewel_id, character_id=char_id, slot_type="inventory"
        ).first()
        if not jewel_item:
            raise ValidationError("Jewel not found in inventory")
        if jewel_item.item_type != "jewel":
            raise ValidationError("Item is not a jewel")

        jewel_item.slot_type = "jewel_socket"
        jewel_item.meta_data = socket_node_id

        session.commit()

        synergy = _calculate_jewel_synergy(session, socket_node_id, jewel_item)

        return jsonify({
            "success": True,
            "socket_node_id": socket_node_id,
            "jewel": jewel_item.to_dict(),
            "synergy": synergy,
        })


@skills_bp.route("/api/game/skills/remove-jewel", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=30, window=60)
def remove_jewel():
    """Remove a jewel from a socket, returning it to inventory."""
    from database import db
    from models.character import Character
    from models.inventory import Inventory

    data = request.get_json()
    char_id = data.get("character_id")
    socket_node_id = data.get("socket_node_id")

    if not char_id or not socket_node_id:
        raise ValidationError("character_id and socket_node_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        jewel_item = session.query(Inventory).filter_by(
            character_id=char_id, slot_type="jewel_socket", metadata=socket_node_id
        ).first()
        if not jewel_item:
            raise ValidationError("No jewel in this socket")

        jewel_item.slot_type = "inventory"
        jewel_item.meta_data = None

        session.commit()

        return jsonify({
            "success": True,
            "jewel": jewel_item.to_dict(),
        })


@skills_bp.route("/api/game/skills/ascendancy/allocate", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=30, window=60)
def allocate_ascendancy():
    """Allocate an ascendancy node."""
    from database import db
    from models.character import Character
    from models.skill import CharacterPassiveAllocation

    data = request.get_json()
    char_id = data.get("character_id")
    node_id = data.get("node_id")
    ascendancy_id = data.get("ascendancy_id")

    if not char_id or not node_id:
        raise ValidationError("character_id and node_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        existing = session.query(CharacterPassiveAllocation).filter_by(
            character_id=char_id, node_id=node_id, is_ascendancy=True
        ).first()
        if existing:
            raise ValidationError("Ascendancy node already allocated")

        if character.ascendancy_points <= 0:
            raise ValidationError("No ascendancy points remaining")

        class_defs = _load_class_defs()
        asc_nodes = class_defs.get("ascendancy_nodes", {})
        node_def = None
        for asc_id, nodes in asc_nodes.items():
            for n in nodes:
                if n["id"] == node_id:
                    node_def = n
                    break

        if not node_def:
            raise ValidationError("Invalid ascendancy node")

        alloc = CharacterPassiveAllocation(
            character_id=char_id,
            node_id=node_id,
            is_ascendancy=True
        )
        session.add(alloc)
        character.ascendancy_points -= 1

        session.commit()

        return jsonify({
            "success": True,
            "ascendancy_points": character.ascendancy_points,
            "node_id": node_id,
        })


@skills_bp.route("/api/game/skills/gem/socket", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=30, window=60)
def socket_gem():
    """Socket a skill gem into an equipment item."""
    from database import db
    from models.character import Character
    from models.skill import CharacterSkillGem
    from models.inventory import Inventory, Equipment

    data = request.get_json()
    char_id = data.get("character_id")
    gem_id = data.get("gem_id")
    item_id = data.get("item_id")
    socket_index = data.get("socket_index", 0)

    if not char_id or not gem_id or not item_id:
        raise ValidationError("character_id, gem_id, and item_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        char_gem = session.query(CharacterSkillGem).filter_by(
            character_id=char_id, id=gem_id
        ).first()
        if not char_gem:
            raise ValidationError("Skill gem not found")

        item = session.query(Equipment).filter_by(
            character_id=char_id, id=item_id
        ).first()
        if not item:
            item_inv = session.query(Inventory).filter_by(
                character_id=char_id, id=item_id
            ).first()
            if not item_inv:
                raise ValidationError("Item not found")
            item = item_inv

        char_gem.socketed_in_item = item_id
        char_gem.socket_index = socket_index

        session.commit()

        return jsonify({
            "success": True,
            "gem": char_gem.to_dict(),
        })


@skills_bp.route("/api/game/skills/gem/unsocket", methods=["POST"])
@require_auth
@rate_limit(key="skills", limit=30, window=60)
def unsocket_gem():
    """Unsocket a skill gem from an item."""
    from database import db
    from models.character import Character
    from models.skill import CharacterSkillGem

    data = request.get_json()
    char_id = data.get("character_id")
    gem_id = data.get("gem_id")

    if not char_id or not gem_id:
        raise ValidationError("character_id and gem_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")
        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        char_gem = session.query(CharacterSkillGem).filter_by(
            character_id=char_id, id=gem_id
        ).first()
        if not char_gem:
            raise ValidationError("Skill gem not found")

        char_gem.socketed_in_item = None
        char_gem.socket_index = -1

        session.commit()

        return jsonify({
            "success": True,
            "gem": char_gem.to_dict(),
        })


# ---- Helper functions ----

def _get_start_node(tree, class_name):
    class_key = class_name.lower()
    for node in tree["nodes"]:
        if node.get("is_start") and node.get("class_only") == class_name:
            return node["id"]
    return None


def _aggregate_stats(tree, allocated_node_ids):
    node_map = {n["id"]: n for n in tree["nodes"]}
    stats = {}
    for nid in allocated_node_ids:
        node = node_map.get(nid)
        if not node or not node.get("stats"):
            continue
        for stat_str in node["stats"]:
            _parse_stat(stats, stat_str)
    return stats


def _parse_stat(stats, stat_str):
    stat_str = str(stat_str).lower()
    import re
    patterns = [
        (r"^\+(\d+) strength$", "strength"),
        (r"^\+(\d+) dexterity$", "dexterity"),
        (r"^\+(\d+) intelligence$", "intelligence"),
        (r"^\+(\d+) max life$", "max_hp"),
        (r"^\+(\d+) max mana$", "max_mana"),
        (r"^\+(\d+(?:\.\d+)?)% life$", "life_percent"),
        (r"^\+(\d+(?:\.\d+)?)% mana$", "mana_percent"),
        (r"^\+(\d+(?:\.\d+)?)% physical damage$", "physical_damage"),
        (r"^\+(\d+(?:\.\d+)?)% fire damage$", "fire_damage"),
        (r"^\+(\d+(?:\.\d+)?)% cold damage$", "cold_damage"),
        (r"^\+(\d+(?:\.\d+)?)% lightning damage$", "lightning_damage"),
        (r"^\+(\d+(?:\.\d+)?)% chaos damage$", "chaos_damage"),
        (r"^\+(\d+(?:\.\d+)?)% spell damage$", "spell_damage"),
        (r"^\+(\d+(?:\.\d+)?)% attack speed$", "attack_speed"),
        (r"^\+(\d+(?:\.\d+)?)% cast speed$", "cast_speed"),
        (r"^\+(\d+(?:\.\d+)?)% crit chance$", "crit_chance"),
        (r"^\+(\d+(?:\.\d+)?)% crit multi$", "crit_multi"),
        (r"^\+(\d+)%? armor$", "armor"),
        (r"^\+(\d+)%? evasion$", "evasion"),
        (r"^\+(\d+)%? energy shield$", "energy_shield"),
        (r"^\+(\d+(?:\.\d+)?)% life regen$", "hp_regen"),
        (r"^\+(\d+(?:\.\d+)?)% mana regen$", "mana_regen"),
        (r"^\+(\d+)%? minion damage$", "minion_damage"),
        (r"^\+(\d+)%? minion life$", "minion_life"),
        (r"^\+(\d+)%? minion speed$", "minion_speed"),
    ]
    for pattern, key in patterns:
        m = re.match(pattern, stat_str)
        if m:
            val = float(m.group(1))
            stats[key] = stats.get(key, 0) + val
            return


def _calculate_jewel_synergy(session, socket_node_id, jewel_item):
    return {}