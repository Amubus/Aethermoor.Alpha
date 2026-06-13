"""
Aethermoor - Codex Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth
from utils.error_handler import ValidationError, NotFoundError

codex_bp = Blueprint("codex", __name__)


# ---- GameAPI-compatible aliases at /api/game/codex ----

@codex_bp.route("/api/game/codex", methods=["GET"])
@require_auth
def game_list_codex():
    """List all codex entries for a character (aliased for GameAPI)."""
    char_id = request.args.get("character_id", type=int)
    entry_type = request.args.get("type")

    if not char_id:
        raise ValidationError("character_id is required")

    from database import db
    from models.codex import CodexEntry

    with db.session_context() as session:
        query = session.query(CodexEntry).filter_by(character_id=char_id)
        if entry_type:
            query = query.filter_by(entry_type=entry_type)

        entries = query.all()
        return jsonify({
            "success": True,
            "entries": [e.to_dict() for e in entries],
        })


@codex_bp.route("/api/codex/list", methods=["GET"])
@require_auth
def list_codex():
    """List all codex entries for a character."""
    from database import db
    from models.codex import CodexEntry

    char_id = request.args.get("character_id", type=int)
    entry_type = request.args.get("type")

    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        query = session.query(CodexEntry).filter_by(character_id=char_id)
        if entry_type:
            query = query.filter_by(entry_type=entry_type)

        entries = query.all()
        return jsonify({
            "success": True,
            "entries": [e.to_dict() for e in entries],
        })


@codex_bp.route("/api/codex/<entry_type>/<entry_id>", methods=["GET"])
@require_auth
def get_codex_entry(entry_type, entry_id):
    """Get a specific codex entry."""
    from database import db
    from models.codex import CodexEntry

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        entry = session.query(CodexEntry).filter_by(
            character_id=char_id, entry_type=entry_type, entry_id=entry_id
        ).first()
        if not entry:
            raise NotFoundError("Codex entry not found")

        return jsonify({"success": True, "entry": entry.to_dict()})


@codex_bp.route("/api/codex/discover", methods=["POST"])
@require_auth
def discover_entry():
    """Discover a new codex entry."""
    from database import db
    from models.codex import CodexEntry
    from engine.discovery import trigger_discovery

    data = request.get_json()
    char_id = data.get("character_id")
    entry_type = data.get("entry_type")
    entry_id = data.get("entry_id")

    if not char_id or not entry_type or not entry_id:
        raise ValidationError("character_id, entry_type, and entry_id are required")

    with db.session_context() as session:
        existing = session.query(CodexEntry).filter_by(
            character_id=char_id, entry_type=entry_type, entry_id=entry_id
        ).first()

        if existing:
            existing.discovery_level = max(existing.discovery_level, 1)
            existing.last_updated = existing.last_updated
            session.flush()
            return jsonify({"success": True, "message": "Entry already discovered", "new": False})

        result = trigger_discovery(char_id, entry_type, entry_id)

        entry = CodexEntry(
            character_id=char_id,
            entry_type=entry_type,
            entry_id=entry_id,
            discovery_level=result.get("discovery_level", 1),
        )
        session.add(entry)
        session.flush()

        return jsonify({
            "success": True,
            "message": result.get("message", "New discovery!"),
            "entry": entry.to_dict(),
            "new": True,
        })
