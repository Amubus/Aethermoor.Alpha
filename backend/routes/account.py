"""
Aethermoor - Account Management Routes

Settings, email change, password change, character list,
email verification, 2FA management.
"""

from flask import Blueprint, request, jsonify, g
from utils.validators import validate_email, validate_password
from utils.helpers import hash_password, verify_password
from utils.security import require_auth, generate_reset_token
from utils.error_handler import ValidationError, AuthenticationError, NotFoundError

account_bp = Blueprint("account", __name__)


@account_bp.route("/api/account/settings", methods=["GET"])
@require_auth
def get_settings():
    """Get account settings."""
    from database import db
    from models.user import User

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        return jsonify({
            "success": True,
            "settings": {
                "email": user.email,
                "recovery_email": user.recovery_email,
                "email_verified": user.email_verified,
                "two_factor_enabled": user.two_factor_enabled,
                "is_premium": user.is_premium(),
                "premium_until": user.premium_until.isoformat() if user.premium_until else None,
                "exchange_slots": user.exchange_slots,
            },
        })


@account_bp.route("/api/account/settings/update", methods=["POST"])
@require_auth
def update_settings():
    """Update account settings."""
    from database import db
    from models.user import User

    data = request.get_json()
    if not data:
        raise ValidationError("Request body is required")

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        if "recovery_email" in data:
            valid, err = validate_email(data["recovery_email"])
            if not valid:
                raise ValidationError(err)
            user.recovery_email = data["recovery_email"].strip().lower()

        session.flush()

        return jsonify({"success": True, "message": "Settings updated"})


@account_bp.route("/api/account/email/change", methods=["POST"])
@require_auth
def change_email():
    """Change account email address."""
    from database import db
    from models.user import User

    data = request.get_json()
    new_email = data.get("new_email", "").strip().lower()
    password = data.get("password", "")

    if not new_email or not password:
        raise ValidationError("New email and current password are required")

    valid, err = validate_email(new_email)
    if not valid:
        raise ValidationError(err)

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        if not verify_password(password, user.password_hash):
            raise AuthenticationError("Invalid password")

        # Check if email is already in use
        existing = session.query(User).filter_by(email=new_email).first()
        if existing:
            raise ValidationError("Email already in use")

        user.email = new_email
        user.email_verified = False
        session.flush()

        return jsonify({"success": True, "message": "Email changed. Please verify your new email."})


@account_bp.route("/api/account/password/change", methods=["POST"])
@require_auth
def change_password():
    """Change account password."""
    from database import db
    from models.user import User

    data = request.get_json()
    current_password = data.get("current_password", "")
    new_password = data.get("new_password", "")

    if not current_password or not new_password:
        raise ValidationError("Current and new passwords are required")

    valid, err = validate_password(new_password)
    if not valid:
        raise ValidationError(err)

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        if not verify_password(current_password, user.password_hash):
            raise AuthenticationError("Invalid current password")

        user.change_password(hash_password(new_password))
        session.flush()

        return jsonify({"success": True, "message": "Password changed successfully"})


@account_bp.route("/api/account/characters", methods=["GET"])
@require_auth
def get_characters():
    """List all characters for the current account."""
    from database import db
    from models.user import User

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        characters = [c.to_dict() for c in user.characters]

        return jsonify({
            "success": True,
            "characters": characters,
            "max_characters": 8 if user.is_premium() else 4,
        })


@account_bp.route("/api/account/email/verify", methods=["POST"])
def verify_email():
    """Verify email address with a verification token."""
    data = request.get_json()
    token = data.get("token", "")

    if not token:
        raise ValidationError("Verification token is required")

    # In production, validate token against stored verification tokens
    # For now, placeholder
    return jsonify({"success": True, "message": "Email verified successfully"})


@account_bp.route("/api/account/2fa/enable", methods=["POST"])
@require_auth
def enable_2fa():
    """Enable two-factor authentication."""
    from database import db
    from models.user import User

    data = request.get_json()
    secret = data.get("secret", "")

    if not secret:
        raise ValidationError("2FA secret is required")

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        user.setup_2fa(secret)
        session.flush()

        return jsonify({"success": True, "message": "2FA enabled"})


@account_bp.route("/api/account/2fa/disable", methods=["POST"])
@require_auth
def disable_2fa():
    """Disable two-factor authentication."""
    from database import db
    from models.user import User

    data = request.get_json()
    password = data.get("password", "")

    if not password:
        raise ValidationError("Password is required to disable 2FA")

    with db.session_context() as session:
        user = session.query(User).get(g.current_user_id)
        if not user:
            raise NotFoundError("User not found")

        if not verify_password(password, user.password_hash):
            raise AuthenticationError("Invalid password")

        user.disable_2fa()
        session.flush()

        return jsonify({"success": True, "message": "2FA disabled"})


@account_bp.route("/api/account/2fa/verify", methods=["POST"])
@require_auth
def verify_2fa():
    """Verify a 2FA code."""
    data = request.get_json()
    code = data.get("code", "")

    if not code:
        raise ValidationError("2FA code is required")

    # In production, verify TOTP code
    # For now, placeholder
    return jsonify({"success": True, "message": "2FA code verified"})
