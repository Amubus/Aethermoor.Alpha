"""
Aethermoor - Chat Routes

Chat connection, sending, history, channels, and whispers.
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, GameError
from utils.validators import validate_chat_message
from config import get_config

chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/api/chat/connect", methods=["POST"])
@require_auth
def connect_chat():
    """Connect to chat system."""
    data = request.get_json()
    character_id = data.get("character_id")

    if not character_id:
        raise ValidationError("character_id is required")

    return jsonify({
        "success": True,
        "message": "Connected to chat",
        "character_id": character_id,
    })


@chat_bp.route("/api/chat/send", methods=["POST"])
@require_auth
@rate_limit(key="chat", limit=20, window=60)
def send_message():
    """Send a chat message."""
    from database import db
    from models.chat import ChatMessage

    data = request.get_json()
    channel = data.get("channel", "local").strip()
    sender_id = data.get("sender_id")
    content = data.get("content", "").strip()

    if not sender_id or not content:
        raise ValidationError("sender_id and content are required")

    valid, err = validate_chat_message(content)
    if not valid:
        raise ValidationError(err)

    with db.session_context() as session:
        message = ChatMessage(
            channel=channel,
            sender_id=sender_id,
            content=content,
            position_x=data.get("position_x"),
            position_y=data.get("position_y"),
            zone_id=data.get("zone_id"),
        )
        session.add(message)
        session.flush()

        return jsonify({
            "success": True,
            "message": message.to_dict(),
        })


@chat_bp.route("/api/chat/history", methods=["GET"])
def get_chat_history():
    """Get chat message history."""
    from database import db
    from models.chat import ChatMessage

    channel = request.args.get("channel", "local")
    limit = request.args.get("limit", get_config().CHAT_HISTORY_LIMIT, type=int)
    zone_id = request.args.get("zone_id")

    with db.session_context() as session:
        query = session.query(ChatMessage).filter_by(channel=channel)
        if zone_id:
            query = query.filter_by(zone_id=zone_id)

        messages = query.order_by(ChatMessage.timestamp.desc()).limit(limit).all()

        return jsonify({
            "success": True,
            "messages": [m.to_dict() for m in reversed(messages)],
        })


@chat_bp.route("/api/chat/channels", methods=["GET"])
def get_channels():
    """Get available chat channels."""
    return jsonify({
        "success": True,
        "channels": ["local", "global", "trade", "guild", "party", "whisper", "system"],
    })


@chat_bp.route("/api/chat/whisper", methods=["POST"])
@require_auth
@rate_limit(key="chat", limit=10, window=60)
def send_whisper():
    """Send a whisper to another player."""
    from database import db
    from models.chat import ChatMessage

    data = request.get_json()
    sender_id = data.get("sender_id")
    recipient_id = data.get("recipient_id")
    content = data.get("content", "").strip()

    if not sender_id or not recipient_id or not content:
        raise ValidationError("sender_id, recipient_id, and content are required")

    valid, err = validate_chat_message(content)
    if not valid:
        raise ValidationError(err)

    with db.session_context() as session:
        message = ChatMessage(
            channel="whisper",
            sender_id=sender_id,
            content=content,
        )
        session.add(message)
        session.flush()

        return jsonify({
            "success": True,
            "message": message.to_dict(),
        })
