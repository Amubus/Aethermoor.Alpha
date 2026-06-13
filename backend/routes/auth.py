"""
Aethermoor - Authentication Routes

Handles registration, login, logout, verification, password reset,
account recovery, and session management.
"""

from flask import Blueprint, request, jsonify, g
from utils.validators import validate_username, validate_email, validate_password
from utils.helpers import hash_password, verify_password, now_utc
from utils.security import (
    rate_limit, create_session, get_session, revoke_session,
    get_user_sessions, revoke_all_user_sessions, record_failed_login,
    check_account_locked, clear_failed_logins, generate_reset_token,
    track_ip,
)
from utils.error_handler import ValidationError, AuthenticationError, NotFoundError
from utils.logging import log_action
import logging

logger = logging.getLogger("aethermoor.auth")
auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/api/auth/register", methods=["POST"])
@rate_limit(key="auth", limit=5, window=60)
def register():
    """Register a new user account."""
    from database import db
    from models.user import User

    data = request.get_json()
    if not data:
        raise ValidationError("Request body is required")

    username = data.get("username", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    # Validate inputs
    valid, err = validate_username(username)
    if not valid:
        raise ValidationError(err)

    valid, err = validate_email(email)
    if not valid:
        raise ValidationError(err)

    valid, err = validate_password(password)
    if not valid:
        raise ValidationError(err)

    # Check if username or email already exists
    with db.session_context() as session:
        existing = session.query(User).filter(
            (User.username == username) | (User.email == email)
        ).first()
        if existing:
            if existing.username == username:
                raise ValidationError("Username already taken")
            raise ValidationError("Email already registered")

        # Create user
        user = User(
            username=username,
            email=email,
            password_hash=hash_password(password),
        )
        session.add(user)
        session.flush()

        log_action(logger, "user_registered", user_id=user.id, details={"username": username})

        return jsonify({
            "success": True,
            "message": "Account created successfully. Please verify your email.",
            "user": {"id": user.id, "username": user.username, "email": user.email},
        }), 201


@auth_bp.route("/api/auth/login", methods=["POST"])
@rate_limit(key="auth", limit=10, window=60)
def login():
    """Authenticate a user and create a session."""
    from database import db
    from models.user import User

    data = request.get_json()
    if not data:
        raise ValidationError("Request body is required")

    identifier = data.get("username", "").strip()
    password = data.get("password", "")

    if not identifier or not password:
        raise ValidationError("Username and password are required")

    ip_address = request.remote_addr
    track_ip(ip_address, "login_attempt")

    with db.session_context() as session:
        user = session.query(User).filter(
            (User.username == identifier) | (User.email == identifier)
        ).first()

        if not user:
            raise AuthenticationError("Invalid credentials")

        # Check if account is banned
        if user.is_currently_banned():
            raise AuthenticationError(
                f"Account is banned. Reason: {user.ban_reason}",
                details={"ban_expires": user.ban_expires.isoformat() if user.ban_expires else "permanent"},
            )

        # Check if account is locked
        is_locked, remaining = check_account_locked(identifier)
        if is_locked or user.is_currently_locked():
            raise AuthenticationError(
                f"Account is locked due to too many failed attempts. Try again in {remaining or 0} seconds.",
                details={"retry_after": remaining},
            )

        # Verify password
        if not verify_password(password, user.password_hash):
            attempts = record_failed_login(identifier)
            user.record_failed_login()
            session.flush()
            raise AuthenticationError("Invalid credentials")

        # Successful login
        clear_failed_logins(identifier)
        user.record_login(ip_address)
        session.flush()

        # Create session
        session_data = create_session(
            user.id, ip_address, request.headers.get("User-Agent", "")
        )

        log_action(logger, "user_login", user_id=user.id, details={"ip": ip_address})

        return jsonify({
            "success": True,
            "message": "Login successful",
            "session_token": session_data["token"],
            "user": user.to_dict(),
        })


@auth_bp.route("/api/auth/logout", methods=["POST"])
def logout():
    """Revoke the current session."""
    token = request.headers.get("X-Session-Token")
    if token:
        revoke_session(token)
    return jsonify({"success": True, "message": "Logged out successfully"})


@auth_bp.route("/api/auth/verify", methods=["GET"])
def verify():
    """Verify the current session is valid."""
    token = request.headers.get("X-Session-Token")
    if not token:
        raise AuthenticationError("No session token provided")

    session_data = get_session(token)
    if not session_data:
        raise AuthenticationError("Invalid or expired session")

    return jsonify({
        "success": True,
        "valid": True,
        "user_id": session_data["user_id"],
        "expires_at": session_data.get("last_active"),
    })


@auth_bp.route("/api/auth/forgot-password", methods=["POST"])
@rate_limit(key="auth", limit=3, window=300)
def forgot_password():
    """Request a password reset token."""
    data = request.get_json()
    email = data.get("email", "").strip().lower()

    if not email:
        raise ValidationError("Email is required")

    from database import db
    from models.user import User

    with db.session_context() as session:
        user = session.query(User).filter_by(email=email).first()
        if user:
            token = generate_reset_token()
            # In production, send email with token
            logger.info(f"Password reset requested for {email}, token: {token[:8]}...")

    # Always return success to prevent email enumeration
    return jsonify({
        "success": True,
        "message": "If an account with that email exists, a password reset link has been sent.",
    })


@auth_bp.route("/api/auth/reset-password", methods=["POST"])
@rate_limit(key="auth", limit=3, window=300)
def reset_password():
    """Reset password using a reset token."""
    data = request.get_json()
    token = data.get("token", "")
    new_password = data.get("new_password", "")

    if not token or not new_password:
        raise ValidationError("Token and new password are required")

    valid, err = validate_password(new_password)
    if not valid:
        raise ValidationError(err)

    # In production, validate token against stored reset tokens
    # For now, this is a placeholder
    raise NotImplementedError("Password reset requires email service integration")


@auth_bp.route("/api/auth/recover-account", methods=["POST"])
@rate_limit(key="auth", limit=2, window=600)
def recover_account():
    """Recover an account using recovery email."""
    data = request.get_json()
    username = data.get("username", "").strip()
    recovery_email = data.get("recovery_email", "").strip().lower()

    if not username or not recovery_email:
        raise ValidationError("Username and recovery email are required")

    from database import db
    from models.user import User

    with db.session_context() as session:
        user = session.query(User).filter_by(username=username).first()
        if user and user.recovery_email == recovery_email:
            token = generate_reset_token()
            logger.info(f"Account recovery requested for {username}")

    return jsonify({
        "success": True,
        "message": "If the recovery email matches, instructions have been sent.",
    })


@auth_bp.route("/api/auth/session/list", methods=["POST"])
def list_sessions():
    """List all active sessions for the current user."""
    token = request.headers.get("X-Session-Token")
    if not token:
        raise AuthenticationError("Authentication required")

    session_data = get_session(token)
    if not session_data:
        raise AuthenticationError("Invalid session")

    sessions = get_user_sessions(session_data["user_id"])
    return jsonify({"success": True, "sessions": sessions})


@auth_bp.route("/api/auth/check-email", methods=["POST"])
@rate_limit(key="auth", limit=20, window=60)
def check_email():
    """Check if an email is available for registration."""
    data = request.get_json()
    email = data.get("email", "").strip().lower()
    
    if not email:
        raise ValidationError("Email is required")
    
    import re
    if not re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', email):
        return jsonify({
            "success": False,
            "available": False,
            "message": "Invalid email format"
        })
    
    from database import db
    from models.user import User
    
    with db.session_context() as session:
        existing = session.query(User).filter_by(email=email).first()
        
        if existing:
            return jsonify({
                "success": True,
                "available": False,
                "message": "Email is already registered"
            })
        
        return jsonify({
            "success": True,
            "available": True,
            "message": "Email is available"
        })


@auth_bp.route("/api/auth/check-username", methods=["POST"])
@rate_limit(key="auth", limit=20, window=60)
def check_username():
    """Check if a username is available for registration."""
    data = request.get_json()
    username = data.get("username", "").strip()
    
    if not username:
        raise ValidationError("Username is required")
    
    from database import db
    from models.user import User
    
    with db.session_context() as session:
        existing = session.query(User).filter_by(username=username).first()
        
        if existing:
            return jsonify({
                "success": True,
                "available": False,
                "message": "Username is already taken"
            })
        
        return jsonify({
            "success": True,
            "available": True,
            "message": "Username is available"
        })


@auth_bp.route("/api/support/tickets", methods=["POST"])
@rate_limit(key="support", limit=10, window=300)
def create_ticket():
    """Create a support ticket (authenticated users and guests)."""
    data = request.get_json() or {}
    
    email = data.get("email", "").strip().lower()
    subject = data.get("subject", "").strip()
    category = data.get("category", "general")
    priority = data.get("priority", "normal")
    description = data.get("description", "").strip()
    
    if not email or not subject or not description:
        raise ValidationError("Email, subject, and description are required")
    
    if not subject or len(subject) < 5:
        raise ValidationError("Subject must be at least 5 characters")
    
    if len(description) < 20:
        raise ValidationError("Description must be at least 20 characters")
    
    valid_categories = ["general", "billing", "technical", "account", "feedback", "other"]
    if category not in valid_categories:
        category = "general"
    
    valid_priorities = ["low", "normal", "high", "urgent"]
    if priority not in valid_priorities:
        priority = "normal"
    
    from database import db
    from models.support import SupportTicket
    from utils.helpers import now_utc
    
    with db.session_context() as session:
        user_id = None
        token = request.headers.get("X-Session-Token")
        if token:
            session_data = get_session(token)
            if session_data:
                user_id = session_data.get("user_id")
        
        ticket = SupportTicket(
            user_id=user_id,
            email=email,
            subject=subject,
            category=category,
            priority=priority,
            description=description,
            status="open"
        )
        session.add(ticket)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": "Support ticket created successfully",
            "ticket_id": ticket.id,
            "ticket_number": ticket.ticket_number
        }), 201


@auth_bp.route("/api/support/tickets/<ticket_number>", methods=["GET"])
def get_ticket(ticket_number):
    """Get a support ticket by ticket number."""
    from database import db
    from models.support import SupportTicket, SupportTicketReply
    
    with db.session_context() as session:
        ticket = session.query(SupportTicket).filter_by(ticket_number=ticket_number).first()
        if not ticket:
            raise NotFoundError("Ticket not found")
        
        replies = session.query(SupportTicketReply).filter_by(ticket_id=ticket.id).order_by(SupportTicketReply.created_at).all()
        
        return jsonify({
            "success": True,
            "ticket": ticket.to_dict(),
            "replies": [r.to_dict() for r in replies]
        })


@auth_bp.route("/api/support/tickets/<ticket_number>/reply", methods=["POST"])
def reply_ticket(ticket_number):
    """Add a reply to a support ticket."""
    data = request.get_json()
    message = data.get("message", "").strip()
    
    if not message or len(message) < 5:
        raise ValidationError("Message must be at least 5 characters")
    
    from database import db
    from models.support import SupportTicket, SupportTicketReply
    
    token = request.headers.get("X-Session-Token")
    if not token:
        raise AuthenticationError("Authentication required to reply")
    
    session_data = get_session(token)
    if not session_data:
        raise AuthenticationError("Invalid session")
    
    with db.session_context() as session:
        ticket = session.query(SupportTicket).filter_by(ticket_number=ticket_number).first()
        if not ticket:
            raise NotFoundError("Ticket not found")
        
        reply = SupportTicketReply(
            ticket_id=ticket.id,
            user_id=session_data["user_id"],
            message=message,
            is_staff_reply=False
        )
        session.add(reply)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": "Reply added successfully",
            "reply_id": reply.id
        })


@auth_bp.route("/api/bugs/report", methods=["POST"])
@rate_limit(key="bugs", limit=10, window=300)
def report_bug():
    """Submit a bug report (authenticated users and guests)."""
    data = request.get_json() or {}
    
    email = data.get("email", "").strip().lower()
    character_name = data.get("character_name", "").strip()
    zone = data.get("zone", "").strip()
    severity = data.get("severity", "medium")
    title = data.get("title", "").strip()
    description = data.get("description", "").strip()
    steps_to_reproduce = data.get("steps_to_reproduce", "").strip()
    expected_behavior = data.get("expected_behavior", "").strip()
    actual_behavior = data.get("actual_behavior", "").strip()
    client_version = data.get("client_version", "")
    
    if not email or not title or not description:
        raise ValidationError("Email, title, and description are required")
    
    if not title or len(title) < 10:
        raise ValidationError("Title must be at least 10 characters")
    
    if len(description) < 20:
        raise ValidationError("Description must be at least 20 characters")
    
    valid_severities = ["low", "medium", "high", "critical"]
    if severity not in valid_severities:
        severity = "medium"
    
    from database import db
    from models.admin import BugReport
    from utils.helpers import now_utc
    
    with db.session_context() as session:
        user_id = None
        token = request.headers.get("X-Session-Token")
        if token:
            session_data = get_session(token)
            if session_data:
                user_id = session_data.get("user_id")
        
        from models.character import Character
        character_id = None
        if character_name:
            char = session.query(Character).filter_by(name=character_name).first()
            if char:
                character_id = char.id
        
        bug_report = BugReport(
            reporter_id=user_id,
            character_id=character_id,
            title=title,
            description=description,
            category="client",
            severity=severity,
            status="open",
            steps_to_reproduce=steps_to_reproduce,
            expected_behavior=expected_behavior,
            actual_behavior=actual_behavior,
            location_zone=zone,
        )
        session.add(bug_report)
        session.flush()
        
        return jsonify({
            "success": True,
            "message": "Bug report submitted successfully",
            "report_id": bug_report.id
        }), 201


@auth_bp.route("/api/auth/session/revoke", methods=["POST"])
def revoke_session_route():
    """Revoke a specific session or all sessions."""
    token = request.headers.get("X-Session-Token")
    if not token:
        raise AuthenticationError("Authentication required")

    session_data = get_session(token)
    if not session_data:
        raise AuthenticationError("Invalid session")

    data = request.get_json() or {}
    revoke_token = data.get("session_token")

    if revoke_token:
        revoke_session(revoke_token)
        return jsonify({"success": True, "message": "Session revoked"})
    else:
        # Revoke all other sessions
        count = revoke_all_user_sessions(session_data["user_id"])
        # Re-create current session
        create_session(session_data["user_id"], session_data["ip_address"])
        return jsonify({"success": True, "message": f"Revoked {count} sessions"})
