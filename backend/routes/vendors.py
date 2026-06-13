"""
Aethermoor - Vendor Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth
from utils.error_handler import ValidationError, NotFoundError, GameError

vendors_bp = Blueprint("vendors", __name__)


@vendors_bp.route("/api/game/npc/buy", methods=["POST"])
@require_auth
def game_buy_from_vendor():
    """Buy from vendor (aliased for GameAPI)."""
    data = request.get_json()
    char_id = data.get("character_id")
    vendor_id = data.get("vendor_id") or data.get("npcId")
    item_id = data.get("item_id")
    quantity = data.get("quantity", 1)

    if not char_id or not vendor_id or not item_id:
        raise ValidationError("character_id, vendor_id, and item_id are required")

    from database import db
    from models.character import Character
    from models.vendor import VendorNPC, VendorStock
    from models.inventory import Inventory
    from models.item import Item
    from engine.vendors import calculate_vendor_price

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        vendor = session.query(VendorNPC).get(vendor_id)
        if not vendor:
            raise NotFoundError("Vendor not found")

        stock = session.query(VendorStock).filter_by(
            vendor_id=vendor_id, item_id=item_id
        ).first()
        if not stock:
            raise ValidationError("Item not available from this vendor")

        item = session.query(Item).get(item_id)
        if not item:
            raise NotFoundError("Item not found")

        price = calculate_vendor_price(item.base_price, "neutral", 0) * quantity
        if character.gold < price:
            raise ValidationError("Not enough gold")

        character.gold -= price

        inv = Inventory(
            character_id=char_id,
            item_id=item_id,
            slot_type="inventory",
            quantity=quantity,
        )
        session.add(inv)
        session.flush()

        return jsonify({
            "success": True,
            "message": f"Purchased {item.name}",
            "gold": character.gold,
            "item": inv.to_dict(),
        })


@vendors_bp.route("/api/game/npc/sell", methods=["POST"])
@require_auth
def game_sell_to_vendor():
    """Sell to vendor (aliased for GameAPI)."""
    data = request.get_json()
    char_id = data.get("character_id")
    item_id = data.get("item_id")
    quantity = data.get("quantity", 1)

    if not char_id or not item_id:
        raise ValidationError("character_id and item_id are required")

    from database import db
    from models.character import Character
    from models.item import Item
    from models.inventory import Inventory
    from engine.vendors import calculate_vendor_sell_price

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        inv = session.query(Inventory).filter_by(
            character_id=char_id, item_id=item_id, slot_type="inventory"
        ).first()
        if not inv:
            raise ValidationError("Item not in inventory")

        item = session.query(Item).get(item_id)
        if not item:
            raise NotFoundError("Item not found")

        sell_price = calculate_vendor_sell_price(item.base_price, "neutral", 0) * quantity
        character.gold += sell_price

        if quantity >= inv.quantity:
            session.delete(inv)
        else:
            inv.quantity -= quantity

        session.flush()

        return jsonify({
            "success": True,
            "message": f"Sold {item.name} for {sell_price} gold",
            "gold": character.gold,
        })


# ---- Original /api/vendors/* endpoints ----


@vendors_bp.route("/api/vendors/list", methods=["GET"])
def list_vendors():
    """List available vendors in a zone."""
    from database import db
    from models.vendor import Vendor

    zone_id = request.args.get("zone_id")

    with db.session_context() as session:
        query = session.query(Vendor).filter_by(is_hidden=False)
        if zone_id:
            query = query.filter_by(zone_id=zone_id)

        vendors = query.all()
        return jsonify({
            "success": True,
            "vendors": [v.to_dict() for v in vendors],
        })


@vendors_bp.route("/api/vendors/<int:vendor_id>/inventory", methods=["GET"])
def get_vendor_inventory(vendor_id):
    """Get a vendor's inventory."""
    from database import db
    from models.vendor import Vendor
    from engine.vendors import restock_vendor_inventory

    with db.session_context() as session:
        vendor = session.query(Vendor).get(vendor_id)
        if not vendor:
            raise NotFoundError("Vendor not found")

        vendor_data = vendor.to_dict()
        vendor_data = restock_vendor_inventory(vendor_data)

        return jsonify({
            "success": True,
            "vendor": vendor_data,
        })


@vendors_bp.route("/api/vendors/<int:vendor_id>/buy", methods=["POST"])
@require_auth
def buy_from_vendor(vendor_id):
    """Buy an item from a vendor."""
    from database import db
    from models.vendor import Vendor
    from engine.vendors import calculate_vendor_price

    data = request.get_json()
    item_template_id = data.get("item_template_id")
    reputation_tier = data.get("reputation_tier", "neutral")
    haggling_skill = data.get("haggling_skill", 0)

    if not item_template_id:
        raise ValidationError("item_template_id is required")

    with db.session_context() as session:
        vendor = session.query(Vendor).get(vendor_id)
        if not vendor:
            raise NotFoundError("Vendor not found")

        price_data = None
        for item in vendor.inventory:
            if item.get("item_template_id") == item_template_id:
                price_data = item
                break

        if not price_data:
            raise NotFoundError("Item not found in vendor inventory")

        price = calculate_vendor_price(price_data.get("price", 0), reputation_tier, haggling_skill)

        return jsonify({
            "success": True,
            "price": price,
            "item": item_template_id,
        })


@vendors_bp.route("/api/vendors/<int:vendor_id>/sell", methods=["POST"])
@require_auth
def sell_to_vendor(vendor_id):
    """Sell an item to a vendor."""
    from database import db
    from models.vendor import Vendor
    from engine.vendors import calculate_vendor_sell_price

    data = request.get_json()
    item_value = data.get("item_value", 0)
    reputation_tier = data.get("reputation_tier", "neutral")
    haggling_skill = data.get("haggling_skill", 0)

    if not item_value:
        raise ValidationError("item_value is required")

    with db.session_context() as session:
        vendor = session.query(Vendor).get(vendor_id)
        if not vendor:
            raise NotFoundError("Vendor not found")

        price = calculate_vendor_sell_price(item_value, reputation_tier, haggling_skill)

        return jsonify({
            "success": True,
            "sell_price": price,
        })
