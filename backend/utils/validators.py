"""
Aethermoor - Input Validation

Comprehensive input validation for all user-facing inputs.
Each validator returns (is_valid, error_message) tuples.
"""

import re
from typing import Tuple, Optional, List
from utils.helpers import sanitize_string


# Validation constants
USERNAME_MIN_LENGTH = 3
USERNAME_MAX_LENGTH = 24
USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9_]+$")

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128

EMAIL_MAX_LENGTH = 254
EMAIL_PATTERN = re.compile(
    r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$"
)

ITEM_NAME_MIN_LENGTH = 1
ITEM_NAME_MAX_LENGTH = 64
ITEM_NAME_PATTERN = re.compile(r"^[a-zA-Z0-9\s\-_'&]+$")

CHAT_MESSAGE_MAX_LENGTH = 256
CHAT_MESSAGE_PATTERN = re.compile(r"^[\x20-\x7E\xA0-\xFF\u0100-\uFFFF]*$")

CHARACTER_NAME_MIN_LENGTH = 2
CHARACTER_NAME_MAX_LENGTH = 24
CHARACTER_NAME_PATTERN = re.compile(r"^[a-zA-Z\s\-_'&]+$")

GUILD_NAME_MIN_LENGTH = 3
GUILD_NAME_MAX_LENGTH = 32
GUILD_TAG_PATTERN = re.compile(r"^[A-Z]{1,5}$")

PET_NAME_MIN_LENGTH = 1
PET_NAME_MAX_LENGTH = 32


def validate_username(username: str) -> Tuple[bool, Optional[str]]:
    """
    Validate a username for registration or display name changes.
    
    Rules:
    - 3-24 characters
    - Alphanumeric and underscores only
    - No leading/trailing underscores
    - No consecutive underscores
    """
    if not username or not isinstance(username, str):
        return False, "Username is required"
    
    username = username.strip()
    
    if len(username) < USERNAME_MIN_LENGTH:
        return False, f"Username must be at least {USERNAME_MIN_LENGTH} characters"
    
    if len(username) > USERNAME_MAX_LENGTH:
        return False, f"Username must be at most {USERNAME_MAX_LENGTH} characters"
    
    if not USERNAME_PATTERN.match(username):
        return False, "Username can only contain letters, numbers, and underscores"
    
    if username.startswith("_") or username.endswith("_"):
        return False, "Username cannot start or end with an underscore"
    
    if "__" in username:
        return False, "Username cannot contain consecutive underscores"
    
    return True, None


def validate_email(email: str) -> Tuple[bool, Optional[str]]:
    """
    Validate an email address format.
    
    Rules:
    - Standard email format
    - Max 254 characters (RFC 5321)
    - No disposable email domains
    """
    if not email or not isinstance(email, str):
        return False, "Email is required"
    
    email = email.strip().lower()
    
    if len(email) > EMAIL_MAX_LENGTH:
        return False, f"Email must be at most {EMAIL_MAX_LENGTH} characters"
    
    if not EMAIL_PATTERN.match(email):
        return False, "Invalid email format"
    
    # Check for common disposable email patterns
    disposable_domains = [
        "tempmail.com", "throwaway.email", "guerrillamail.com",
        "mailinator.com", "yopmail.com", "sharklasers.com",
    ]
    domain = email.split("@")[-1]
    if domain in disposable_domains:
        return False, "Disposable email addresses are not allowed"
    
    return True, None


def validate_password(password: str) -> Tuple[bool, Optional[str]]:
    """
    Validate a password for account creation or password changes.
    
    Rules:
    - 8-128 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit
    - At least one special character
    - Not a common password
    """
    if not password or not isinstance(password, str):
        return False, "Password is required"
    
    if len(password) < PASSWORD_MIN_LENGTH:
        return False, f"Password must be at least {PASSWORD_MIN_LENGTH} characters"
    
    if len(password) > PASSWORD_MAX_LENGTH:
        return False, f"Password must be at most {PASSWORD_MAX_LENGTH} characters"
    
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter"
    
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter"
    
    if not re.search(r"[0-9]", password):
        return False, "Password must contain at least one digit"
    
    if not re.search(r"[!@#$%^&*()_+\-=\[\]{}|;:,.<>?/~`]", password):
        return False, "Password must contain at least one special character"
    
    # Check against common passwords
    common_passwords = [
        "password", "password1", "password123", "12345678",
        "qwerty123", "abc123456", "letmein1", "welcome1",
    ]
    if password.lower() in common_passwords:
        return False, "Password is too common, please choose a stronger password"
    
    return True, None


def validate_item_name(name: str) -> Tuple[bool, Optional[str]]:
    """
    Validate an item name for custom naming or display.
    
    Rules:
    - 1-64 characters
    - Letters, numbers, spaces, hyphens, apostrophes, ampersands, underscores
    """
    if not name or not isinstance(name, str):
        return False, "Item name is required"
    
    name = name.strip()
    
    if len(name) < ITEM_NAME_MIN_LENGTH:
        return False, f"Item name must be at least {ITEM_NAME_MIN_LENGTH} character"
    
    if len(name) > ITEM_NAME_MAX_LENGTH:
        return False, f"Item name must be at most {ITEM_NAME_MAX_LENGTH} characters"
    
    if not ITEM_NAME_PATTERN.match(name):
        return False, "Item name contains invalid characters"
    
    return True, None


def validate_chat_message(message: str) -> Tuple[bool, Optional[str]]:
    """
    Validate a chat message before sending.
    
    Rules:
    - Non-empty
    - Max 256 characters
    - Only printable characters
    - No excessive whitespace
    """
    if not message or not isinstance(message, str):
        return False, "Message cannot be empty"
    
    message = message.strip()
    
    if len(message) == 0:
        return False, "Message cannot be empty"
    
    if len(message) > CHAT_MESSAGE_MAX_LENGTH:
        return False, f"Message must be at most {CHAT_MESSAGE_MAX_LENGTH} characters"
    
    if not CHAT_MESSAGE_PATTERN.match(message):
        return False, "Message contains invalid characters"
    
    # Check for excessive whitespace (more than 3 consecutive spaces)
    if re.search(r" {4,}", message):
        return False, "Message contains excessive whitespace"
    
    return True, None


def validate_character_name(name: str) -> Tuple[bool, Optional[str]]:
    """
    Validate a character name for creation.
    
    Rules:
    - 2-24 characters
    - Letters, spaces, hyphens, apostrophes, ampersands only
    - No leading/trailing spaces
    - No consecutive spaces
    """
    if not name or not isinstance(name, str):
        return False, "Character name is required"
    
    name = name.strip()
    
    if len(name) < CHARACTER_NAME_MIN_LENGTH:
        return False, f"Character name must be at least {CHARACTER_NAME_MIN_LENGTH} characters"
    
    if len(name) > CHARACTER_NAME_MAX_LENGTH:
        return False, f"Character name must be at most {CHARACTER_NAME_MAX_LENGTH} characters"
    
    if not CHARACTER_NAME_PATTERN.match(name):
        return False, "Character name can only contain letters, spaces, hyphens, apostrophes, and ampersands"
    
    if "  " in name:
        return False, "Character name cannot contain consecutive spaces"
    
    return True, None


def validate_guild_name(name: str) -> Tuple[bool, Optional[str]]:
    """Validate a guild name."""
    if not name or not isinstance(name, str):
        return False, "Guild name is required"
    
    name = name.strip()
    
    if len(name) < GUILD_NAME_MIN_LENGTH:
        return False, f"Guild name must be at least {GUILD_NAME_MIN_LENGTH} characters"
    
    if len(name) > GUILD_NAME_MAX_LENGTH:
        return False, f"Guild name must be at most {GUILD_NAME_MAX_LENGTH} characters"
    
    return True, None


def validate_guild_tag(tag: str) -> Tuple[bool, Optional[str]]:
    """Validate a guild tag (1-5 uppercase letters)."""
    if not tag or not isinstance(tag, str):
        return False, "Guild tag is required"
    
    tag = tag.strip().upper()
    
    if not GUILD_TAG_PATTERN.match(tag):
        return False, "Guild tag must be 1-5 uppercase letters"
    
    return True, None


def validate_pet_name(name: str) -> Tuple[bool, Optional[str]]:
    """Validate a pet name."""
    if not name or not isinstance(name, str):
        return False, "Pet name is required"
    
    name = name.strip()
    
    if len(name) < PET_NAME_MIN_LENGTH:
        return False, "Pet name cannot be empty"
    
    if len(name) > PET_NAME_MAX_LENGTH:
        return False, f"Pet name must be at most {PET_NAME_MAX_LENGTH} characters"
    
    return True, None


def validate_zone_id(zone_id: str) -> Tuple[bool, Optional[str]]:
    """Validate a zone identifier."""
    if not zone_id or not isinstance(zone_id, str):
        return False, "Zone ID is required"
    
    if not re.match(r"^[a-z_][a-z0-9_]*$", zone_id):
        return False, "Invalid zone ID format"
    
    return True, None


def validate_coordinates(x: float, y: float) -> Tuple[bool, Optional[str]]:
    """Validate world coordinates."""
    try:
        x = float(x)
        y = float(y)
    except (TypeError, ValueError):
        return False, "Invalid coordinates"
    
    # World bounds: -10000 to 10000 in each direction
    if abs(x) > 10000 or abs(y) > 10000:
        return False, "Coordinates out of world bounds"
    
    return True, None


def validate_integer(value, min_val: Optional[int] = None, max_val: Optional[int] = None, field_name: str = "Value") -> Tuple[bool, Optional[str]]:
    """Validate an integer value with optional range."""
    try:
        value = int(value)
    except (TypeError, ValueError):
        return False, f"{field_name} must be a valid integer"
    
    if min_val is not None and value < min_val:
        return False, f"{field_name} must be at least {min_val}"
    
    if max_val is not None and value > max_val:
        return False, f"{field_name} must be at most {max_val}"
    
    return True, None


def validate_float(value, min_val: Optional[float] = None, max_val: Optional[float] = None, field_name: str = "Value") -> Tuple[bool, Optional[str]]:
    """Validate a float value with optional range."""
    try:
        value = float(value)
    except (TypeError, ValueError):
        return False, f"{field_name} must be a valid number"
    
    if min_val is not None and value < min_val:
        return False, f"{field_name} must be at least {min_val}"
    
    if max_val is not None and value > max_val:
        return False, f"{field_name} must be at most {max_val}"
    
    return True, None


def validate_pagination(page: int, per_page: int) -> Tuple[bool, Optional[str]]:
    """Validate pagination parameters."""
    if page < 1:
        return False, "Page must be at least 1"
    
    if per_page < 1 or per_page > 100:
        return False, "Per page must be between 1 and 100"
    
    return True, None
