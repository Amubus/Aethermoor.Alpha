"""
Aethermoor - Centralized Error Handling

Custom exception classes and error response formatters
for consistent error handling across all services.
"""

import logging
import traceback
from typing import Optional, Dict, Any
from flask import jsonify

logger = logging.getLogger("aethermoor.error_handler")


class AethermoorError(Exception):
    """Base exception for all Aethermoor errors."""
    status_code = 500
    error_code = "INTERNAL_ERROR"

    def __init__(self, message: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.message = message
        self.details = details or {}


class ValidationError(AethermoorError):
    """Raised when input validation fails."""
    status_code = 400
    error_code = "VALIDATION_ERROR"


class AuthenticationError(AethermoorError):
    """Raised when authentication fails."""
    status_code = 401
    error_code = "AUTHENTICATION_ERROR"


class AuthorizationError(AethermoorError):
    """Raised when user lacks permission."""
    status_code = 403
    error_code = "AUTHORIZATION_ERROR"


class NotFoundError(AethermoorError):
    """Raised when a requested resource is not found."""
    status_code = 404
    error_code = "NOT_FOUND"


class RateLimitError(AethermoorError):
    """Raised when rate limit is exceeded."""
    status_code = 429
    error_code = "RATE_LIMIT_EXCEEDED"


class GameError(AethermoorError):
    """Raised for game logic errors (invalid action, insufficient resources, etc.)."""
    status_code = 400
    error_code = "GAME_ERROR"


class CrashRecoveryError(AethermoorError):
    """Raised when crash recovery encounters an unrecoverable state."""
    status_code = 500
    error_code = "CRASH_RECOVERY_ERROR"


class ConflictError(AethermoorError):
    """Raised when an operation conflicts with current state."""
    status_code = 409
    error_code = "CONFLICT"


class MaintenanceError(AethermoorError):
    """Raised when server is in maintenance mode."""
    status_code = 503
    error_code = "MAINTENANCE"


def format_error_response(error: AethermoorError) -> tuple:
    """
    Format an error into a standardized JSON response.
    
    Response format:
    {
        "success": false,
        "error": {
            "code": "ERROR_CODE",
            "message": "Human-readable message",
            "details": {}
        }
    }
    
    Returns:
        Tuple of (response_dict, status_code)
    """
    response = {
        "success": False,
        "error": {
            "code": error.error_code,
            "message": error.message,
        }
    }
    if error.details:
        response["error"]["details"] = error.details

    return jsonify(response), error.status_code


def handle_unknown_error(error: Exception) -> tuple:
    """
    Handle unexpected errors that don't have a custom exception class.
    Logs the full traceback and returns a sanitized error response.
    """
    logger.error(f"Unhandled exception: {error}")
    logger.error(traceback.format_exc())

    response = {
        "success": False,
        "error": {
            "code": "INTERNAL_ERROR",
            "message": "An unexpected error occurred. Please try again later.",
        }
    }
    return jsonify(response), 500


def register_error_handlers(app):
    """
    Register all error handlers with the Flask application.
    This ensures consistent error responses across all routes.
    """
    @app.errorhandler(ValidationError)
    def handle_validation_error(error):
        logger.warning(f"Validation error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(AuthenticationError)
    def handle_auth_error(error):
        logger.warning(f"Authentication error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(AuthorizationError)
    def handle_authz_error(error):
        logger.warning(f"Authorization error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(NotFoundError)
    def handle_not_found_error(error):
        logger.warning(f"Not found error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(RateLimitError)
    def handle_rate_limit_error(error):
        logger.warning(f"Rate limit error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(GameError)
    def handle_game_error(error):
        logger.warning(f"Game error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(CrashRecoveryError)
    def handle_crash_recovery_error(error):
        logger.error(f"Crash recovery error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(ConflictError)
    def handle_conflict_error(error):
        logger.warning(f"Conflict error: {error.message}")
        return format_error_response(error)

    @app.errorhandler(MaintenanceError)
    def handle_maintenance_error(error):
        logger.info(f"Maintenance mode: {error.message}")
        return format_error_response(error)

    @app.errorhandler(404)
    def handle_404(error):
        return jsonify({
            "success": False,
            "error": {
                "code": "NOT_FOUND",
                "message": "The requested resource was not found.",
            }
        }), 404

    @app.errorhandler(405)
    def handle_405(error):
        return jsonify({
            "success": False,
            "error": {
                "code": "METHOD_NOT_ALLOWED",
                "message": "The HTTP method is not allowed for this endpoint.",
            }
        }), 405

    @app.errorhandler(500)
    def handle_500(error):
        return handle_unknown_error(error)

    @app.errorhandler(Exception)
    def handle_exception(error):
        if isinstance(error, AethermoorError):
            return format_error_response(error)
        return handle_unknown_error(error)
