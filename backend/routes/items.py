"""
Aethermoor - Item Routes

Item generation, crafting, enchanting, and filter data.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from engine.items import generate_item, calculate_item_value
from engine.crafting import apply_orb, apply_essence, apply_crafting_bench

items_bp = Blueprint("items", __name__)


@items_bp.route("/api/items/generate", methods=["GET"])
@require_auth
def generate_item_route():
    """Generate a new item (for testing/drops)."""
    base_type = request.args.get("base_type", "longsword")
    item_level = int(request.args.get("item_level", 1))
    forced_rarity = request.args.get("rarity")
    zone_quality_shift = int(request.args.get("zone_quality_shift", 0))

    item = generate_item(
        base_type=base_type,
        item_level=item_level,
        forced_rarity=forced_rarity,
        zone_quality_shift=zone_quality_shift,
    )

    item["estimated_value"] = calculate_item_value(item)

    return jsonify({
        "success": True,
        "item": item,
    })


@items_bp.route("/api/items/craft", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=30, window=60)
def craft_item():
    """Craft or modify an item using an orb or essence."""
    data = request.get_json()
    item_id = data.get("item_id")
    currency_type = data.get("currency_type")  # orb or essence ID

    if not item_id or not currency_type:
        raise ValidationError("item_id and currency_type are required")

    from database import db
    from models.item import Item

    with db.session_context() as session:
        item = session.query(Item).get(item_id)
        if not item:
            raise NotFoundError("Item not found")

        item_data = item.to_dict()

        if currency_type.endswith("essence"):
            success, result, message = apply_essence(item_data, currency_type)
        else:
            success, result, message = apply_orb(item_data, currency_type)

        if not success:
            raise GameError(message)

        if result is None:
            # Item was destroyed (corruption)
            session.delete(item)
            return jsonify({
                "success": True,
                "message": message,
                "item_destroyed": True,
            })

        # Update item in database
        for key, value in result.items():
            if hasattr(item, key):
                setattr(item, key, value)

        session.flush()

        return jsonify({
            "success": True,
            "message": message,
            "item": item.to_dict(),
        })


@items_bp.route("/api/items/enchant", methods=["POST"])
@require_auth
def enchant_item():
    """Enchant an item at the crafting bench."""
    data = request.get_json()
    item_id = data.get("item_id")
    recipe_id = data.get("recipe_id")

    if not item_id or not recipe_id:
        raise ValidationError("item_id and recipe_id are required")

    from database import db
    from models.item import Item

    with db.session_context() as session:
        item = session.query(Item).get(item_id)
        if not item:
            raise NotFoundError("Item not found")

        item_data = item.to_dict()
        success, result, message = apply_crafting_bench(item_data, recipe_id)

        if not success:
            raise GameError(message)

        for key, value in result.items():
            if hasattr(item, key):
                setattr(item, key, value)

        session.flush()

        return jsonify({
            "success": True,
            "message": message,
            "item": item.to_dict(),
        })


@items_bp.route("/api/items/filter/data", methods=["GET"])
def get_filter_data():
    """Get filter preset data for the client."""
    from engine.filter_engine import FILTER_PRESETS

    return jsonify({
        "success": True,
        "presets": {k: v for k, v in FILTER_PRESETS.items()},
    })
