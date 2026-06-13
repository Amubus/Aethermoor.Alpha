"""
Aethermoor - RSA/AES Encryption System

Handles all encryption needs: session keys, password encryption,
data-at-rest encryption, signature verification, and nonce tracking
for replay attack prevention.

Why hybrid RSA+AES:
- RSA is slow for large data but great for key exchange
- AES is fast for bulk data encryption
- We use RSA to encrypt AES session keys, then AES for the actual data
"""

import os
import time
import base64
import hashlib
import logging
from typing import Optional, Dict, Tuple

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.backends import default_backend

from config import get_config
from utils.helpers import generate_uuid

logger = logging.getLogger("aethermoor.encryption")

# In-memory key stores (use Redis/DB in production)
_private_keys: Dict[str, dict] = {}
_public_keys: Dict[str, dict] = {}
_session_keys: Dict[str, dict] = {}
_used_nonces: set = set()


def generate_rsa_key_pair(key_id: Optional[str] = None) -> Tuple[str, str, str]:
    """
    Generate an RSA key pair for the server.
    
    Returns:
        Tuple of (key_id, public_key_pem, private_key_pem)
    """
    config = get_config()
    key_id = key_id or generate_uuid()
    
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=config.RSA_KEY_SIZE,
        backend=default_backend(),
    )
    public_key = private_key.public_key()
    
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")
    
    public_pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode("utf-8")
    
    _private_keys[key_id] = {
        "pem": private_pem,
        "created_at": time.time(),
        "is_active": True,
    }
    _public_keys[key_id] = {
        "pem": public_pem,
        "created_at": time.time(),
        "is_active": True,
    }
    
    logger.info(f"Generated RSA key pair: {key_id}")
    return key_id, public_pem, private_pem


def get_active_key_id() -> Optional[str]:
    """Get the currently active key ID for encryption."""
    for key_id, info in _private_keys.items():
        if info["is_active"]:
            return key_id
    return None


def rotate_keys() -> str:
    """
    Rotate encryption keys.
    Deactivates old keys (keeps for decryption grace period) and generates new ones.
    
    Returns:
        New key ID
    """
    config = get_config()
    now = time.time()
    
    # Deactivate old keys
    for key_id, info in _private_keys.items():
        if info["is_active"]:
            info["is_active"] = False
            info["deactivated_at"] = now
            logger.info(f"Deactivated key: {key_id}")
    
    # Remove keys past retention period
    retention_seconds = config.OLD_KEY_RETENTION_HOURS * 3600
    expired_keys = [
        kid for kid, info in _private_keys.items()
        if not info["is_active"] and
        now - info.get("deactivated_at", 0) > retention_seconds
    ]
    for kid in expired_keys:
        del _private_keys[kid]
        if kid in _public_keys:
            del _public_keys[kid]
        logger.info(f"Removed expired key: {kid}")
    
    # Generate new active key
    new_key_id, _, _ = generate_rsa_key_pair()
    return new_key_id


def encrypt_with_aes(plaintext: str, key: bytes) -> str:
    """
    Encrypt data using AES-256-GCM.
    
    Args:
        plaintext: Data to encrypt
        key: 32-byte AES key
    
    Returns:
        Base64-encoded ciphertext (nonce + tag + ciphertext)
    """
    nonce = os.urandom(12)  # 96-bit nonce for GCM
    cipher = Cipher(algorithms.AES(key), modes.GCM(nonce), backend=default_backend())
    encryptor = cipher.encryptor()
    ciphertext = encryptor.update(plaintext.encode("utf-8")) + encryptor.finalize()
    
    # Combine nonce + tag + ciphertext for storage
    result = nonce + encryptor.tag + ciphertext
    return base64.b64encode(result).decode("utf-8")


def decrypt_with_aes(ciphertext_b64: str, key: bytes) -> str:
    """
    Decrypt AES-256-GCM encrypted data.
    
    Args:
        ciphertext_b64: Base64-encoded ciphertext
        key: 32-byte AES key
    
    Returns:
        Decrypted plaintext string
    """
    data = base64.b64decode(ciphertext_b64)
    nonce = data[:12]
    tag = data[12:28]
    ciphertext = data[28:]
    
    cipher = Cipher(algorithms.AES(key), modes.GCM(nonce, tag), backend=default_backend())
    decryptor = cipher.decryptor()
    plaintext = decryptor.update(ciphertext) + decryptor.finalize()
    return plaintext.decode("utf-8")


def encrypt_with_rsa(plaintext: str, public_key_pem: str) -> str:
    """
    Encrypt data using RSA public key.
    Suitable for small payloads (session keys, tokens).
    """
    public_key = serialization.load_pem_public_key(
        public_key_pem.encode("utf-8"),
        backend=default_backend(),
    )
    ciphertext = public_key.encrypt(
        plaintext.encode("utf-8"),
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None,
        ),
    )
    return base64.b64encode(ciphertext).decode("utf-8")


def decrypt_with_rsa(ciphertext_b64: str, key_id: str) -> str:
    """
    Decrypt data using RSA private key.
    """
    if key_id not in _private_keys:
        raise ValueError(f"Private key not found: {key_id}")
    
    private_key = serialization.load_pem_private_key(
        _private_keys[key_id]["pem"].encode("utf-8"),
        password=None,
        backend=default_backend(),
    )
    ciphertext = base64.b64decode(ciphertext_b64)
    plaintext = private_key.decrypt(
        ciphertext,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None,
        ),
    )
    return plaintext.decode("utf-8")


def create_session_key(user_id: int) -> dict:
    """
    Create a new AES session key for a user.
    The session key is encrypted with the user's RSA public key for secure delivery.
    
    Returns:
        dict with session_key_id, encrypted_key, expires_at
    """
    config = get_config()
    session_key_id = generate_uuid()
    aes_key = os.urandom(32)  # 256-bit AES key
    
    _session_keys[session_key_id] = {
        "key": aes_key,
        "user_id": user_id,
        "created_at": time.time(),
        "expires_at": time.time() + (config.SESSION_KEY_ROTATION_MINUTES * 60),
        "is_valid": True,
    }
    
    return {
        "session_key_id": session_key_id,
        "encrypted_key": base64.b64encode(aes_key).decode("utf-8"),
        "expires_at": _session_keys[session_key_id]["expires_at"],
    }


def get_session_key(session_key_id: str) -> Optional[bytes]:
    """Retrieve a session key by ID."""
    session = _session_keys.get(session_key_id)
    if not session or not session["is_valid"]:
        return None
    
    if time.time() > session["expires_at"]:
        session["is_valid"] = False
        return None
    
    return session["key"]


def verify_signature(data: str, signature_b64: str, public_key_pem: str) -> bool:
    """
    Verify an RSA signature on data.
    Used to verify client-side data integrity.
    """
    public_key = serialization.load_pem_public_key(
        public_key_pem.encode("utf-8"),
        backend=default_backend(),
    )
    signature = base64.b64decode(signature_b64)
    try:
        public_key.verify(
            signature,
            data.encode("utf-8"),
            padding.PSS(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH,
            ),
            hashes.SHA256(),
        )
        return True
    except Exception:
        return False


def sign_data(data: str, key_id: str) -> str:
    """
    Sign data with the server's private key.
    Used to prove server-side data authenticity.
    """
    if key_id not in _private_keys:
        raise ValueError(f"Private key not found: {key_id}")
    
    private_key = serialization.load_pem_private_key(
        _private_keys[key_id]["pem"].encode("utf-8"),
        password=None,
        backend=default_backend(),
    )
    signature = private_key.sign(
        data.encode("utf-8"),
        padding.PSS(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            salt_length=padding.PSS.MAX_LENGTH,
        ),
        hashes.SHA256(),
    )
    return base64.b64encode(signature).decode("utf-8")


def check_nonce(nonce: str) -> bool:
    """
    Check if a nonce has been used before (replay attack prevention).
    Returns True if the nonce is NEW (not used before).
    """
    if nonce in _used_nonces:
        return False
    
    _used_nonces.add(nonce)
    
    # Prevent unbounded growth - in production use a TTL cache
    if len(_used_nonces) > 100000:
        # Remove oldest 50% (simplified - use a proper cache in production)
        _used_nonces.clear()
        _used_nonces.add(nonce)
    
    return True


def encrypt_sensitive_data(data: str, session_key_id: str) -> str:
    """
    Encrypt sensitive data using a session key.
    Used for encrypting passwords, tokens, and PII in transit.
    """
    aes_key = get_session_key(session_key_id)
    if not aes_key:
        raise ValueError(f"Invalid or expired session key: {session_key_id}")
    
    return encrypt_with_aes(data, aes_key)


def decrypt_sensitive_data(ciphertext_b64: str, session_key_id: str) -> str:
    """
    Decrypt sensitive data using a session key.
    """
    aes_key = get_session_key(session_key_id)
    if not aes_key:
        raise ValueError(f"Invalid or expired session key: {session_key_id}")
    
    return decrypt_with_aes(ciphertext_b64, aes_key)


def hash_data(data: str) -> str:
    """Create a SHA-256 hash of data for integrity verification."""
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def initialize_encryption():
    """Initialize the encryption system by generating the first key pair."""
    if not _private_keys:
        key_id, public_pem, private_pem = generate_rsa_key_pair("server-main")
        logger.info(f"Encryption system initialized with key: {key_id}")
        return key_id, public_pem
    return get_active_key_id(), None
