"""
Aethermoor - Guild Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.validators import validate_guild_name, validate_guild_tag

guild_bp = Blueprint("guild", __name__)


@guild_bp.route("/api/guild/create", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=3, window=300)
def create_guild():
    """Create a new guild."""
    from database import db
    from models.guild import Guild, GuildMember

    data = request.get_json()
    name = data.get("name", "").strip()
    tag = data.get("tag", "").strip().upper()
    leader_id = data.get("leader_id")

    if not name or not tag or not leader_id:
        raise ValidationError("name, tag, and leader_id are required")

    valid, err = validate_guild_name(name)
    if not valid:
        raise ValidationError(err)

    valid, err = validate_guild_tag(tag)
    if not valid:
        raise ValidationError(err)

    with db.session_context() as session:
        existing = session.query(Guild).filter(
            (Guild.name == name) | (Guild.tag == tag)
        ).first()
        if existing:
            raise ValidationError("Guild name or tag already taken")

        guild = Guild(name=name, tag=tag, leader_id=leader_id)
        session.add(guild)
        session.flush()

        member = GuildMember(guild_id=guild.id, character_id=leader_id, rank="leader")
        session.add(member)
        session.flush()

        return jsonify({
            "success": True,
            "message": "Guild created",
            "guild": guild.to_dict(),
        }), 201


@guild_bp.route("/api/guild/info", methods=["GET"])
def get_guild_info():
    """Get guild information."""
    from database import db
    from models.guild import Guild

    guild_id = request.args.get("guild_id", type=int)
    if not guild_id:
        raise ValidationError("guild_id is required")

    with db.session_context() as session:
        guild = session.query(Guild).get(guild_id)
        if not guild:
            raise NotFoundError("Guild not found")

        return jsonify({"success": True, "guild": guild.to_dict()})


@guild_bp.route("/api/guild/join", methods=["POST"])
@require_auth
def join_guild():
    """Request to join a guild."""
    from database import db
    from models.guild import Guild, GuildMember

    data = request.get_json()
    guild_id = data.get("guild_id")
    character_id = data.get("character_id")

    if not guild_id or not character_id:
        raise ValidationError("guild_id and character_id are required")

    with db.session_context() as session:
        guild = session.query(Guild).get(guild_id)
        if not guild:
            raise NotFoundError("Guild not found")

        if guild.member_count >= guild.max_members:
            raise GameError("Guild is full")

        existing = session.query(GuildMember).filter_by(
            guild_id=guild_id, character_id=character_id
        ).first()
        if existing:
            raise GameError("Already a member of this guild")

        member = GuildMember(guild_id=guild_id, character_id=character_id, rank="initiate")
        session.add(member)
        guild.member_count += 1
        session.flush()

        return jsonify({"success": True, "message": "Joined guild"})


@guild_bp.route("/api/guild/leave", methods=["POST"])
@require_auth
def leave_guild():
    """Leave a guild."""
    from database import db
    from models.guild import Guild, GuildMember

    data = request.get_json()
    guild_id = data.get("guild_id")
    character_id = data.get("character_id")

    if not guild_id or not character_id:
        raise ValidationError("guild_id and character_id are required")

    with db.session_context() as session:
        member = session.query(GuildMember).filter_by(
            guild_id=guild_id, character_id=character_id
        ).first()
        if not member:
            raise NotFoundError("Not a member of this guild")

        guild = session.query(Guild).get(guild_id)
        if guild and guild.leader_id == character_id:
            raise GameError("Guild leader cannot leave. Transfer leadership first.")

        session.delete(member)
        if guild:
            guild.member_count = max(0, guild.member_count - 1)

        session.flush()
        return jsonify({"success": True, "message": "Left guild"})


@guild_bp.route("/api/guild/mission/accept", methods=["POST"])
@require_auth
def accept_guild_mission():
    """Accept a guild mission."""
    data = request.get_json()
    guild_id = data.get("guild_id")
    mission_id = data.get("mission_id")

    if not guild_id or not mission_id:
        raise ValidationError("guild_id and mission_id are required")

    return jsonify({"success": True, "message": "Mission accepted"})


@guild_bp.route("/api/guild/members", methods=["GET"])
def get_guild_members():
    """Get guild member list."""
    from database import db
    from models.guild import GuildMember

    guild_id = request.args.get("guild_id", type=int)
    if not guild_id:
        raise ValidationError("guild_id is required")

    with db.session_context() as session:
        members = session.query(GuildMember).filter_by(guild_id=guild_id).all()
        return jsonify({
            "success": True,
            "members": [m.to_dict() for m in members],
        })
