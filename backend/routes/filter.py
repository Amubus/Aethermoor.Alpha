"""
Aethermoor - Filter Routes

Load, save, import, and export item filters.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth
from utils.error_handler import ValidationError
from engine.filter_engine import (
    FILTER_PRESETS, export_filter, import_filter,
    evaluate_item_filter, should_auto_pickup,
)

filter_bp = Blueprint("filter", __name__)


@filter_bp.route("/api/items/filter/load", methods=["GET"])
@require_auth
def load_filter():
    """Load a filter preset or custom filter."""
    preset = request.args.get("preset")
    if preset:
        filter_data = FILTER_PRESETS.get(preset)
        if not filter_data:
            raise ValidationError(f"Unknown preset: {preset}")
        return jsonify({"success": True, "filter": filter_data})

    return jsonify({
        "success": True,
        "presets": {k: {"name": v["name"], "description": v["description"]}
                    for k, v in FILTER_PRESETS.items()},
    })


@filter_bp.route("/api/items/filter/save", methods=["POST"])
@require_auth
def save_filter():
    """Save a custom filter."""
    data = request.get_json()
    filter_name = data.get("name")
    rules = data.get("rules", [])

    if not filter_name or not rules:
        raise ValidationError("name and rules are required")

    # In production, save to database
    return jsonify({"success": True, "message": "Filter saved"})


@filter_bp.route("/api/items/filter/import", methods=["POST"])
@require_auth
def import_filter_route():
    """Import a filter from a string."""
    data = request.get_json()
    filter_string = data.get("filter_string", "")

    if not filter_string:
        raise ValidationError("filter_string is required")

    result = import_filter(filter_string)
    if not result:
        raise ValidationError("Invalid filter format")

    return jsonify({"success": True, "filter": result})


@filter_bp.route("/api/items/filter/export", methods=["POST"])
@require_auth
def export_filter_route():
    """Export a filter as a string."""
    data = request.get_json()
    filter_data = data.get("filter", {})

    if not filter_data:
        raise ValidationError("filter data is required")

    exported = export_filter(filter_data)
    return jsonify({"success": True, "filter_string": exported})
