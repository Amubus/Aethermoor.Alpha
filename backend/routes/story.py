"""
Aethermoor - Story Routes

Story progress, cutscene completion, and codex viewing.
"""

from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth
from utils.error_handler import ValidationError, NotFoundError
from utils.broadcast import get_sid

story_bp = Blueprint("story", __name__)


def _broadcast_cutscene(char_id, cutscene_data):
    """Broadcast cutscene to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    socketio.emit('cutscene', cutscene_data, room=sid)


@story_bp.route("/api/story/progress", methods=["GET"])
@require_auth
def get_story_progress():
    """Get character's story progress."""
    from database import db
    from models.story import StoryProgress

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        progress = session.query(StoryProgress).filter_by(character_id=char_id).first()
        if not progress:
            progress = StoryProgress(character_id=char_id)
            session.add(progress)
            session.flush()

        return jsonify({
            "success": True,
            "progress": progress.to_dict(),
        })


@story_bp.route("/api/story/cutscene/complete", methods=["POST"])
@require_auth
def complete_cutscene():
    """Mark a cutscene as completed."""
    from database import db
    from models.story import StoryProgress
    from engine.story import advance_story, get_cutscene_trigger

    data = request.get_json()
    char_id = data.get("character_id")
    cutscene_id = data.get("cutscene_id")
    step_id = data.get("step_id")

    if not char_id or not step_id:
        raise ValidationError("character_id and step_id are required")

    with db.session_context() as session:
        progress = session.query(StoryProgress).filter_by(character_id=char_id).first()
        if not progress:
            raise NotFoundError("Story progress not found")

        progress_data = {
            "current_act": progress.current_act,
            "current_step": progress.current_step,
            "completed_acts": progress.completed_acts,
            "completed_steps": progress.completed_steps,
            "story_flags": progress.story_flags,
        }

        progress_data = advance_story(progress_data, step_id)

        progress.current_act = progress_data["current_act"]
        progress.current_step = progress_data["current_step"]
        progress.completed_acts = progress_data["completed_acts"]
        progress.completed_steps = progress_data["completed_steps"]
        progress.story_flags = progress_data["story_flags"]

        session.flush()

        cutscene = get_cutscene_trigger(step_id)

        if cutscene:
            _broadcast_cutscene(char_id, cutscene)

        return jsonify({
            "success": True,
            "progress": progress.to_dict(),
            "cutscene": cutscene,
        })


@story_bp.route("/api/story/codex", methods=["GET"])
@require_auth
def get_codex():
    """Get codex entries."""
    from engine.story import CODEX_LORE, get_available_codex

    char_id = request.args.get("character_id", type=int)
    completed_steps = request.args.get("completed_steps", "").split(",") if request.args.get("completed_steps") else []

    entries = get_available_codex(completed_steps)

    return jsonify({
        "success": True,
        "entries": entries,
        "total": len(CODEX_LORE),
    })
