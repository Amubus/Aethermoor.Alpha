"""
Aethermoor - Structured Logging System

Provides JSON-formatted logging with per-service log files,
log rotation, and request logging decorators.
"""

import os
import json
import logging
import traceback
from datetime import datetime, timezone
from functools import wraps
from logging.handlers import RotatingFileHandler

from config import get_config


class JSONFormatter(logging.Formatter):
    """
    Formats log records as JSON for machine-readable log output.
    This enables log aggregation tools to parse and index logs efficiently.
    """

    def format(self, record):
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno,
        }

        # Include exception info if present
        if record.exc_info and record.exc_info[0] is not None:
            log_entry["exception"] = {
                "type": record.exc_info[0].__name__,
                "message": str(record.exc_info[1]),
                "traceback": traceback.format_exception(*record.exc_info),
            }

        # Include any extra fields added via logger.extra()
        for key in ["user_id", "character_id", "ip_address", "request_id",
                     "session_id", "zone_id", "action", "target"]:
            if hasattr(record, key):
                log_entry[key] = getattr(record, key)

        return json.dumps(log_entry)


class RequestLogger:
    """
    Logs HTTP request details including method, path, status code, and duration.
    Used as a before/after request hook in Flask apps.
    """

    def __init__(self, logger_name="request"):
        self.logger = logging.getLogger(logger_name)

    def log_request_start(self, request):
        """Log the start of a request."""
        self.logger.info(
            f"Request started: {request.method} {request.path}",
            extra={
                "method": request.method,
                "path": request.path,
                "ip_address": request.remote_addr,
                "request_id": getattr(request, "request_id", "unknown"),
            },
        )

    def log_request_end(self, request, response, duration_ms):
        """Log the completion of a request."""
        level = logging.WARNING if response.status_code >= 400 else logging.INFO
        self.logger.log(
            level,
            f"Request completed: {request.method} {request.path} {response.status_code} ({duration_ms:.1f}ms)",
            extra={
                "method": request.method,
                "path": request.path,
                "status_code": response.status_code,
                "duration_ms": round(duration_ms, 1),
                "ip_address": request.remote_addr,
                "request_id": getattr(request, "request_id", "unknown"),
            },
        )


def setup_logging(app=None, service_name="backend"):
    """
    Configure the logging system for the application.
    
    Creates per-service log files with rotation and JSON formatting.
    Also configures console output for development.
    
    Args:
        app: Flask application instance (optional)
        service_name: Name of the service (login_server, game_server, chat_server)
    
    Returns:
        dict of configured loggers
    """
    config = get_config()
    log_dir = config.LOG_DIR
    os.makedirs(log_dir, exist_ok=True)

    # Root logger configuration
    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, config.LOG_LEVEL, logging.INFO))

    # Clear existing handlers
    root_logger.handlers = []

    # JSON file handler with rotation
    log_file = os.path.join(log_dir, f"{service_name}.log")
    file_handler = RotatingFileHandler(
        log_file,
        maxBytes=config.LOG_MAX_FILE_SIZE_MB * 1024 * 1024,
        backupCount=config.LOG_RETENTION_DAYS,
    )
    file_handler.setFormatter(JSONFormatter())
    file_handler.setLevel(getattr(logging, config.LOG_LEVEL, logging.INFO))
    root_logger.addHandler(file_handler)

    # Console handler for development (human-readable)
    if config.DEBUG:
        console_handler = logging.StreamHandler()
        console_handler.setFormatter(logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        ))
        console_handler.setLevel(logging.DEBUG)
        root_logger.addHandler(console_handler)

    # Service-specific loggers
    loggers = {}
    for logger_name in ["auth", "gameplay", "combat", "items", "economy",
                         "chat", "admin", "world", "crash_recovery"]:
        logger = logging.getLogger(f"aethermoor.{logger_name}")
        loggers[logger_name] = logger

    return loggers


def log_action(logger, action: str, user_id=None, character_id=None,
               details=None, level="INFO"):
    """
    Log a structured action event.
    
    Args:
        logger: Logger instance
        action: Action description
        user_id: Associated user ID
        character_id: Associated character ID
        details: Additional context dict
        level: Log level name
    """
    extra = {
        "action": action,
    }
    if user_id:
        extra["user_id"] = user_id
    if character_id:
        extra["character_id"] = character_id
    if details:
        extra["details"] = json.dumps(details)

    log_method = getattr(logger, level.lower(), logger.info)
    log_method(action, extra=extra)


def log_request(func):
    """
    Decorator that logs function calls with timing.
    Useful for tracking expensive operations.
    """
    @wraps(func)
    def wrapper(*args, **kwargs):
        logger = logging.getLogger(f"aethermoor.{func.__module__}")
        start = datetime.now(timezone.utc)
        logger.info(f"Starting {func.__name__}")
        try:
            result = func(*args, **kwargs)
            duration = (datetime.now(timezone.utc) - start).total_seconds() * 1000
            logger.info(f"Completed {func.__name__} in {duration:.1f}ms")
            return result
        except Exception as e:
            duration = (datetime.now(timezone.utc) - start).total_seconds() * 1000
            logger.error(f"Failed {func.__name__} after {duration:.1f}ms: {e}")
            raise
    return wrapper
