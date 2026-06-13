"""
Aethermoor - Mail Routes
"""

from flask import Blueprint, request, jsonify, g
from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError, GameError
from config import get_config

mail_bp = Blueprint("mail", __name__)


@mail_bp.route("/api/mail/send", methods=["POST"])
@require_auth
@rate_limit(key="combat", limit=10, window=60)
def send_mail():
    """Send mail to another character."""
    from database import db
    from models.mail import Mail

    data = request.get_json()
    from_id = data.get("from_character_id")
    to_id = data.get("to_character_id")
    subject = data.get("subject", "").strip()
    body = data.get("body", "")
    attachments = data.get("attachments", [])
    gold_amount = data.get("gold_amount", 0)

    if not to_id or not subject:
        raise ValidationError("to_character_id and subject are required")

    if len(attachments) > get_config().MAIL_MAX_ATTACHMENTS:
        raise ValidationError(f"Maximum {get_config().MAIL_MAX_ATTACHMENTS} attachments")

    with db.session_context() as session:
        mail = Mail(
            from_character_id=from_id,
            to_character_id=to_id,
            subject=subject,
            body=body,
            attachments=attachments,
            gold_amount=gold_amount,
        )
        session.add(mail)
        session.flush()

        return jsonify({
            "success": True,
            "message": "Mail sent",
            "mail": mail.to_dict(),
        })


@mail_bp.route("/api/mail/inbox", methods=["GET"])
@require_auth
def get_inbox():
    """Get character's mail inbox."""
    from database import db
    from models.mail import Mail

    char_id = request.args.get("character_id", type=int)
    if not char_id:
        raise ValidationError("character_id is required")

    with db.session_context() as session:
        mails = session.query(Mail).filter_by(
            to_character_id=char_id
        ).order_by(Mail.sent_at.desc()).limit(get_config().MAIL_MAX_INBOX).all()

        return jsonify({
            "success": True,
            "mails": [m.to_dict() for m in mails],
        })


@mail_bp.route("/api/mail/<int:mail_id>", methods=["GET"])
@require_auth
def get_mail(mail_id):
    """Get a specific mail message."""
    from database import db
    from models.mail import Mail

    with db.session_context() as session:
        mail = session.query(Mail).get(mail_id)
        if not mail:
            raise NotFoundError("Mail not found")

        mail.is_read = True
        session.flush()

        return jsonify({"success": True, "mail": mail.to_dict()})


@mail_bp.route("/api/mail/<int:mail_id>/delete", methods=["POST"])
@require_auth
def delete_mail(mail_id):
    """Delete a mail message."""
    from database import db
    from models.mail import Mail

    with db.session_context() as session:
        mail = session.query(Mail).get(mail_id)
        if not mail:
            raise NotFoundError("Mail not found")

        session.delete(mail)
        return jsonify({"success": True, "message": "Mail deleted"})


@mail_bp.route("/api/mail/<int:mail_id>/claim", methods=["POST"])
@require_auth
def claim_mail(mail_id):
    """Claim attachments and gold from mail."""
    from database import db
    from models.mail import Mail
    from utils.helpers import now_utc

    with db.session_context() as session:
        mail = session.query(Mail).get(mail_id)
        if not mail:
            raise NotFoundError("Mail not found")

        if mail.claimed_at:
            raise GameError("Mail already claimed")

        mail.claimed_at = now_utc()
        session.flush()

        return jsonify({
            "success": True,
            "message": "Attachments claimed",
            "attachments": mail.attachments,
            "gold": mail.gold_amount,
        })
