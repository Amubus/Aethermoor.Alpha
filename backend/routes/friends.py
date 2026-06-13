"""
Aethermoor - Friends Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from config import get_config

friends_bp = Blueprint("friends", __name__)


@friends_bp.route("/api/friends/request", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def request_friend():
    """Send a friend request."""
    from database import db
    from models.friends import Friend

    data = request.get_json()
    requester_id = data.get("requester_id")
    recipient_id = data.get("recipient_id")

    if not requester_id or not recipient_id:
        raise ValidationError("requester_id and recipient_id are required")

    if requester_id == recipient_id:
        raise ValidationError("Cannot friend yourself")

    with db.session_context() as session:
        existing = session.query(Friend).filter(
            ((Friend.requester_id == requester_id) & (Friend.recipient_id == recipient_id)) |
            ((Friend.requester_id == recipient_id) & (Friend.recipient_id == requester_id))
        ).first()
        if existing:
            raise GameError("Friend request already exists")

        friend = Friend(requester_id=requester_id, recipient_id=recipient_id)
        session.add(friend)
        session.flush()

        return jsonify({"success": True, "message": "Friend request sent"})


@friends_bp.route("/api/friends/accept", methods=["POST"])
@require_auth
def accept_friend():
    """Accept a friend request."""
    from database import db
    from models.friends import Friend
    from utils.helpers import now_utc

    data = request.get_json()
    recipient_id = data.get("recipient_id")
    requester_id = data.get("requester_id")

    if not recipient_id or not requester_id:
        raise ValidationError("recipient_id and requester_id are required")

    with db.session_context() as session:
        friend = session.query(Friend).filter_by(
            requester_id=requester_id, recipient_id=recipient_id, status="pending"
        ).first()
        if not friend:
            raise NotFoundError("Friend request not found")

        friend.status = "accepted"
        friend.accepted_at = now_utc()
        session.flush()

        return jsonify({"success": True, "message": "Friend request accepted"})


@friends_bp.route("/api/friends/remove", methods=["POST"])
@require_auth
def remove_friend():
    """Remove a friend."""
    from database import db
    from models.friends import Friend

    data = request.get_json()
    char_id = data.get("character_id")
    friend_id = data.get("friend_id")

    if not char_id or not friend_id:
        raise ValidationError("character_id and friend_id are required")

    with db.session_context() as session:
        friend = session.query(Friend).filter(
            ((Friend.requester_id == char_id) & (Friend.recipient_id == friend_id)) |
            ((Friend.requester_id == friend_id) & (Friend.recipient_id == char_id))
        ).first()
        if not friend:
            raise NotFoundError("Friend relationship not found")

        session.delete(friend)
        return jsonify({"success": True, "message": "Friend removed"})


@friends_bp.route("/api/friends/list", methods=["GET"])
@require_auth
def get_friends():
    """Get friend list."""
    from database import db
    from models.friends import Friend

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        friends = session.query(Friend).filter(
            ((Friend.requester_id == char_id) | (Friend.recipient_id == char_id)) &
            (Friend.status == "accepted")
        ).all()

        result = []
        for f in friends:
            friend_id = f.recipient_id if f.requester_id == char_id else f.requester_id
            result.append({
                "character_id": friend_id,
                "status": f.status,
                "accepted_at": f.accepted_at.isoformat() if f.accepted_at else None,
            })

        return jsonify({"success": True, "friends": result})


@friends_bp.route("/api/friends/online", methods=["GET"])
@require_auth
def get_online_friends():
    """Get online friends."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    # In production, check against active sessions
    return jsonify({"success": True, "online_friends": []})
