"""
Aethermoor - Inventory Routes

Inventory management, equipment, and item movement.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from config import get_config
from database import db

inventory_bp = Blueprint("inventory", __name__)


@inventory_bp.route("/api/game/inventory", methods=["GET"])
@require_auth
def get_game_inventory():
    """Get player inventory (aliased at /api/game/inventory for GameAPI compatibility)."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    from models.character import Character
    from models.inventory import Inventory, Equipment

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        inv_items = session.query(Inventory).filter_by(
            character_id=char_id, slot_type="inventory"
        ).all()

        equipped = session.query(Equipment).filter_by(character_id=char_id).all()

        return jsonify({
            "success": True,
            "inventory": [i.to_dict() for i in inv_items],
            "equipment": {e.slot_name: e.to_dict() for e in equipped},
            "max_slots": get_config().DEFAULT_INVENTORY_SLOTS,
        })


@inventory_bp.route("/api/game/inventory/move", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=30, window=60)
def move_game_item():
    """Move item in inventory (aliased at /api/game/inventory/move)."""
    data = request.get_json()
    char_id = data.get("character_id")
    item_id = data.get("item_id")
    from_slot = data.get("from_slot")
    to_slot = data.get("to_slot")
    to_tab = data.get("to_tab", 0)

    if not char_id or not item_id or from_slot is None or to_slot is None:
        raise ValidationError("character_id, item_id, from_slot, and to_slot are required")

    with db.session_context() as session:
        from database import db
        from models.inventory import Inventory

        inv_entry = session.query(Inventory).filter_by(
            character_id=char_id, item_id=item_id
        ).first()

        if not inv_entry:
            raise NotFoundError("Item not found in inventory")

        existing = session.query(Inventory).filter_by(
            character_id=char_id, slot_type=inv_entry.slot_type,
            slot_index=to_slot, tab_index=to_tab,
        ).first()

        if existing:
            existing.slot_index, inv_entry.slot_index = inv_entry.slot_index, existing.slot_index
        else:
            inv_entry.slot_index = to_slot
            inv_entry.tab_index = to_tab

        session.commit()

        return jsonify({"success": True})


@inventory_bp.route("/api/inventory/<int:char_id>", methods=["GET"])
@require_auth
def get_inventory(char_id):
    """Get character inventory."""
    from database import db
    from models.character import Character
    from models.inventory import Inventory, Equipment

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        if character.user_id != g.current_user_id:
            raise ValidationError("Access denied")

        # Get inventory items
        inv_items = session.query(Inventory).filter_by(
            character_id=char_id, slot_type="inventory"
        ).all()

        # Get equipped items
        equipped = session.query(Equipment).filter_by(character_id=char_id).all()

        return jsonify({
            "success": True,
            "inventory": [i.to_dict() for i in inv_items],
            "equipment": {e.slot_name: e.to_dict() for e in equipped},
            "max_slots": get_config().DEFAULT_INVENTORY_SLOTS,
        })


@inventory_bp.route("/api/inventory/move", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=30, window=60)
def move_item():
    """Move an item within inventory or between tabs."""
    from database import db
    from models.inventory import Inventory

    data = request.get_json()
    char_id = data.get("character_id")
    item_id = data.get("item_id")
    from_slot = data.get("from_slot")
    to_slot = data.get("to_slot")
    to_tab = data.get("to_tab", 0)

    if not char_id or not item_id or from_slot is None or to_slot is None:
        raise ValidationError("character_id, item_id, from_slot, and to_slot are required")

    with db.session_context() as session:
        inv_entry = session.query(Inventory).filter_by(
            character_id=char_id, item_id=item_id
        ).first()

        if not inv_entry:
            raise NotFoundError("Item not found in inventory")

        # Check if target slot is occupied
        existing = session.query(Inventory).filter_by(
            character_id=char_id, slot_type=inv_entry.slot_type,
            slot_index=to_slot, tab_index=to_tab,
        ).first()

        if existing:
            # Swap items
            existing.slot_index = from_slot
            session.flush()

        inv_entry.slot_index = to_slot
        inv_entry.tab_index = to_tab
        session.flush()

        return jsonify({"success": True, "message": "Item moved"})


@inventory_bp.route("/api/inventory/equip", methods=["POST"])
@require_auth
def equip_item():
    """Equip an item from inventory."""
    from database import db
    from models.inventory import Inventory, Equipment
    from models.item import Item

    data = request.get_json()
    char_id = data.get("character_id")
    item_id = data.get("item_id")
    slot_name = data.get("slot_name")

    if not char_id or not item_id or not slot_name:
        raise ValidationError("character_id, item_id, and slot_name are required")

    with db.session_context() as session:
        # Check if item exists and belongs to character
        item = session.query(Item).get(item_id)
        if not item:
            raise NotFoundError("Item not found")

        # Remove existing equipment in this slot
        existing_equip = session.query(Equipment).filter_by(
            character_id=char_id, slot_name=slot_name,
        ).first()

        if existing_equip:
            # Unequip existing item
            existing_inv = session.query(Inventory).filter_by(
                character_id=char_id, item_id=existing_equip.item_id,
            ).first()
            if existing_inv:
                existing_inv.slot_type = "inventory"
                existing_inv.equipped_to = None

            session.delete(existing_equip)

        # Create new equipment entry
        equipment = Equipment(
            character_id=char_id,
            slot_name=slot_name,
            item_id=item_id,
        )
        session.add(equipment)

        # Update inventory entry
        inv_entry = session.query(Inventory).filter_by(
            character_id=char_id, item_id=item_id,
        ).first()
        if inv_entry:
            inv_entry.slot_type = "equipped"
            inv_entry.equipped_to = char_id

        session.flush()

        return jsonify({"success": True, "message": f"Equipped to {slot_name}"})


@inventory_bp.route("/api/inventory/unequip", methods=["POST"])
@require_auth
def unequip_item():
    """Unequip an item."""
    from database import db
    from models.inventory import Inventory, Equipment

    data = request.get_json()
    char_id = data.get("character_id")
    slot_name = data.get("slot_name")

    if not char_id or not slot_name:
        raise ValidationError("character_id and slot_name are required")

    with db.session_context() as session:
        equipment = session.query(Equipment).filter_by(
            character_id=char_id, slot_name=slot_name,
        ).first()

        if not equipment:
            raise NotFoundError(f"No item equipped in {slot_name}")

        # Update inventory entry
        inv_entry = session.query(Inventory).filter_by(
            character_id=char_id, item_id=equipment.item_id,
        ).first()
        if inv_entry:
            inv_entry.slot_type = "inventory"
            inv_entry.equipped_to = None

        session.delete(equipment)
        session.flush()

        return jsonify({"success": True, "message": f"Unequipped from {slot_name}"})
