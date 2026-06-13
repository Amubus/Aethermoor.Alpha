"""
Aethermoor - Challenge Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth
from utils.error_handler import ValidationError, NotFoundError
from utils.helpers import now_utc

challenge_bp = Blueprint("challenge", __name__)


# ---- GameAPI-compatible aliases at /api/game/challenges ----

@challenge_bp.route("/api/game/challenges", methods=["GET"])
@require_auth
def game_list_challenges():
    """List all active challenges (aliased for GameAPI)."""
    from database import db
    from models.challenge import Challenge

    with db.session_context() as session:
        challenges = session.query(Challenge).filter_by(is_active=True).all()
        return jsonify({
            "success": True,
            "daily": [c.to_dict() for c in challenges if c.challenge_type == "daily"],
            "weekly": [c.to_dict() for c in challenges if c.challenge_type == "weekly"],
        })


@challenge_bp.route("/api/challenges/list", methods=["GET"])
def list_challenges():
    """List all active challenges."""
    from database import db
    from models.challenge import Challenge

    with db.session_context() as session:
        challenges = session.query(Challenge).filter_by(is_active=True).all()
        return jsonify({
            "success": True,
            "challenges": [c.to_dict() for c in challenges],
        })


@challenge_bp.route("/api/challenges/progress", methods=["GET"])
@require_auth
def get_challenge_progress():
    """Get character's challenge progress."""
    from database import db
    from models.challenge import ChallengeProgress

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        progress = session.query(ChallengeProgress).filter_by(character_id=char_id).all()
        return jsonify({
            "success": True,
            "progress": [p.to_dict() for p in progress],
        })


@challenge_bp.route("/api/challenges/claim", methods=["POST"])
@require_auth
def claim_challenge_reward():
    """Claim a completed challenge reward."""
    from database import db
    from models.challenge import ChallengeProgress
    from models.character import Character

    data = request.get_json()
    char_id = data.get("character_id")
    challenge_id = data.get("challenge_id")

    if not char_id or not challenge_id:
        raise ValidationError("character_id and challenge_id are required")

    with db.session_context() as session:
        progress = session.query(ChallengeProgress).filter_by(
            character_id=char_id, challenge_id=challenge_id
        ).first()
        if not progress:
            raise NotFoundError("Challenge progress not found")

        if not progress.is_completed:
            raise GameError("Challenge not completed")

        if progress.reward_claimed:
            raise GameError("Reward already claimed")

        progress.reward_claimed = True
        session.flush()

        return jsonify({"success": True, "message": "Challenge reward claimed"})
