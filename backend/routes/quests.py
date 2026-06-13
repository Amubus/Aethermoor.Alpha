"""
Aethermoor - Quest Routes

Quest listing, acceptance, progress, and completion.
"""

from flask import Blueprint, request, jsonify, g, current_app
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from utils.broadcast import get_sid

quests_bp = Blueprint("quests", __name__)


def _broadcast_quest_update(char_id, quest_data):
    """Broadcast quest update to player via WebSocket."""
    socketio = getattr(current_app, 'socketio', None)
    if not socketio:
        return
    sid = get_sid(char_id)
    if not sid:
        return
    socketio.emit('quest_update', quest_data, room=sid)


# ---- GameAPI-compatible aliases at /api/game/quests ----

@quests_bp.route("/api/game/quests", methods=["GET"])
@require_auth
def get_all_quests():
    """Get all quest data: active, available, completed."""
    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    from database import db
    from models.character import Character
    from models.quest import Quest, CharacterQuest
    from engine.quests import get_available_quests as engine_get_available

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        completed_ids = [
            cq.quest_id for cq in session.query(CharacterQuest).filter_by(
                character_id=char_id, status="completed"
            ).all()
        ]

        active = session.query(CharacterQuest).filter_by(
            character_id=char_id, status="active"
        ).all()

        all_quests = session.query(Quest).all()
        available = engine_get_available(character.level, character.current_zone, completed_ids,
                                        [q.to_dict() for q in all_quests])

        return jsonify({
            "success": True,
            "active": [
                _merge_quest_progress(cq, session)
                for cq in active
            ],
            "available": available,
            "completed": completed_ids,
        })


@quests_bp.route("/api/game/quests/accept", methods=["POST"])
@require_auth
def game_accept_quest():
    """Accept a quest (aliased for GameAPI)."""
    data = request.get_json()
    char_id = data.get("character_id")
    quest_id = data.get("quest_id") or data.get("questId")

    if not char_id or not quest_id:
        raise ValidationError("character_id and quest_id are required")

    from database import db
    from models.character import Character
    from models.quest import Quest, CharacterQuest
    from engine.quests import accept_quest as engine_accept

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        quest = session.query(Quest).get(quest_id)
        if not quest:
            raise NotFoundError("Quest not found")

        success, quest_data, message = engine_accept(
            char_id, quest_id, quest.to_dict(), character.level
        )

        if not success:
            raise GameError(message)

        cq = CharacterQuest(
            character_id=char_id,
            quest_id=quest_id,
            objectives=quest_data["objectives"],
        )
        session.add(cq)
        session.flush()

        return jsonify({
            "success": True,
            "message": message,
            "quest": cq.to_dict(),
        })


@quests_bp.route("/api/game/quests/turnin", methods=["POST"])
@require_auth
def game_turnin_quest():
    """Turn in / complete a quest (aliased for GameAPI)."""
    data = request.get_json()
    char_id = data.get("character_id")
    quest_id = data.get("quest_id") or data.get("questId")

    if not char_id or not quest_id:
        raise ValidationError("character_id and quest_id are required")

    from database import db
    from models.character import Character
    from models.quest import CharacterQuest, Quest
    from engine.quests import complete_quest as engine_complete, check_quest_completion

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        cq = session.query(CharacterQuest).filter_by(
            character_id=char_id, quest_id=quest_id, status="active"
        ).first()
        quest = session.query(Quest).get(quest_id)

        if not cq or not quest:
            raise NotFoundError("Quest not found")

        if not check_quest_completion({"objectives": cq.objectives}):
            raise GameError("Quest objectives not complete")

        success, reward_data, message = engine_complete(
            {"objectives": cq.objectives}, quest.to_dict()
        )

        if not success:
            raise GameError(message)

        cq.status = "completed"
        cq.completed_at = cq.last_updated

        for reward in reward_data.get("rewards", []):
            if reward["type"] == "xp":
                character.add_xp(session, reward["value"])

        session.flush()

        _broadcast_quest_update(char_id, {
            "type": "completed",
            "questId": quest_id,
            "rewards": reward_data.get("rewards", []),
        })

        return jsonify({
            "success": True,
            "message": message,
            "rewards": reward_data.get("rewards", []),
        })


@quests_bp.route("/api/game/quests/abandon", methods=["POST"])
@require_auth
def game_abandon_quest():
    """Abandon an active quest."""
    data = request.get_json()
    char_id = data.get("character_id")
    quest_id = data.get("questId") or data.get("quest_id")

    if not char_id or not quest_id:
        raise ValidationError("character_id and quest_id are required")

    from database import db
    from models.quest import CharacterQuest

    with db.session_context() as session:
        cq = session.query(CharacterQuest).filter_by(
            character_id=char_id, quest_id=quest_id, status="active"
        ).first()
        if not cq:
            raise NotFoundError("Active quest not found")

        cq.status = "abandoned"
        session.flush()

        return jsonify({
            "success": True,
            "message": f"Quest abandoned.",
        })


def _merge_quest_progress(cq, session):
    """Merge CharacterQuest progress with Quest data into a single dict."""
    from models.quest import Quest
    quest = session.query(Quest).get(cq.quest_id)
    base = quest.to_dict() if quest else {}
    progress = cq.to_dict()
    for k, v in progress.items():
        if k not in ("quest_id", "character_id"):
            base[k] = v
    return base


# ---- Original /api/quests/* endpoints ----


@quests_bp.route("/api/quests/available", methods=["GET"])
@require_auth
def get_available_quests():
    """Get quests available to the character."""
    from database import db
    from models.character import Character
    from models.quest import Quest, CharacterQuest
    from engine.quests import get_available_quests as engine_get_available

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        completed = [
            cq.quest_id for cq in session.query(CharacterQuest).filter_by(
                character_id=char_id, status="completed"
            ).all()
        ]

        all_quests = session.query(Quest).all()
        available = engine_get_available(character.level, character.current_zone, completed,
                                          [q.to_dict() for q in all_quests])

        return jsonify({
            "success": True,
            "quests": available,
        })


@quests_bp.route("/api/quests/accept", methods=["POST"])
@require_auth
def accept_quest():
    """Accept a quest."""
    from database import db
    from models.character import Character
    from models.quest import Quest, CharacterQuest
    from engine.quests import accept_quest as engine_accept

    data = request.get_json()
    char_id = data.get("character_id")
    quest_id = data.get("quest_id")

    if not char_id or not quest_id:
        raise ValidationError("character_id and quest_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        if not character:
            raise NotFoundError("Character not found")

        quest = session.query(Quest).get(quest_id)
        if not quest:
            raise NotFoundError("Quest not found")

        success, quest_data, message = engine_accept(
            char_id, quest_id, quest.to_dict(), character.level
        )

        if not success:
            raise GameError(message)

        cq = CharacterQuest(
            character_id=char_id,
            quest_id=quest_id,
            objectives=quest_data["objectives"],
        )
        session.add(cq)
        session.flush()

        return jsonify({
            "success": True,
            "message": message,
            "quest": cq.to_dict(),
        })


@quests_bp.route("/api/quests/active", methods=["GET"])
@require_auth
def get_active_quests():
    """Get active quests for a character."""
    from database import db
    from models.quest import CharacterQuest, Quest

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        active = session.query(CharacterQuest).filter_by(
            character_id=char_id, status="active"
        ).all()

        result = []
        for cq in active:
            quest = session.query(Quest).get(cq.quest_id)
            result.append({
                "quest": quest.to_dict() if quest else {},
                "progress": cq.to_dict(),
            })

        return jsonify({"success": True, "quests": result})


@quests_bp.route("/api/quests/progress", methods=["POST"])
@require_auth
def update_quest_progress():
    """Update quest objective progress."""
    from database import db
    from models.quest import CharacterQuest
    from engine.quests import update_quest_progress as engine_update

    data = request.get_json()
    char_id = data.get("character_id")
    quest_id = data.get("quest_id")
    objective_type = data.get("objective_type")
    target = data.get("target")
    amount = data.get("amount", 1)

    if not char_id or not quest_id:
        raise ValidationError("character_id and quest_id are required")

    with db.session_context() as session:
        cq = session.query(CharacterQuest).filter_by(
            character_id=char_id, quest_id=quest_id, status="active"
        ).first()
        if not cq:
            raise NotFoundError("Active quest not found")

        progress_data = {"objectives": cq.objectives}
        engine_update(progress_data, objective_type, target, amount)
        cq.objectives = progress_data["objectives"]
        session.flush()

        is_complete = cq.is_complete()
        
        _broadcast_quest_update(char_id, {
            "type": "progress",
            "questId": quest_id,
            "objectives": cq.objectives,
            "is_complete": is_complete,
        })

        return jsonify({
            "success": True,
            "objectives": cq.objectives,
            "is_complete": is_complete,
        })


@quests_bp.route("/api/quests/complete", methods=["POST"])
@require_auth
def complete_quest():
    """Complete a quest and claim rewards."""
    from database import db
    from models.character import Character
    from models.quest import CharacterQuest, Quest
    from engine.quests import complete_quest as engine_complete, check_quest_completion

    data = request.get_json()
    char_id = data.get("character_id")
    quest_id = data.get("quest_id")

    if not char_id or not quest_id:
        raise ValidationError("character_id and quest_id are required")

    with db.session_context() as session:
        character = session.query(Character).get(char_id)
        cq = session.query(CharacterQuest).filter_by(
            character_id=char_id, quest_id=quest_id, status="active"
        ).first()
        quest = session.query(Quest).get(quest_id)

        if not cq or not quest:
            raise NotFoundError("Quest not found")

        if not check_quest_completion({"objectives": cq.objectives}):
            raise GameError("Quest objectives not complete")

        success, reward_data, message = engine_complete(
            {"objectives": cq.objectives}, quest.to_dict()
        )

        if not success:
            raise GameError(message)

        cq.status = "completed"
        cq.completed_at = cq.last_updated

        # Apply rewards
        for reward in reward_data.get("rewards", []):
            if reward["type"] == "xp":
                character.add_xp(session, reward["value"])
            elif reward["type"] == "gold":
                pass  # Would add to character's gold

        session.flush()

        return jsonify({
            "success": True,
            "message": message,
            "rewards": reward_data.get("rewards", []),
        })
