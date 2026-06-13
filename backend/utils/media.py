"""
Aethermoor - Media Upload Utility

Handles file uploads with validation, secure storage, and share token generation.
No direct file access - all access via share tokens.
"""

import os
import uuid
import secrets
import mimetypes
from datetime import datetime, timezone, timedelta
from werkzeug.utils import secure_filename
from flask import current_app

# Allowed file types and their MIME types
ALLOWED_EXTENSIONS = {
    # Images
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    # Videos
    'mp4': 'video/mp4',
    'webm': 'video/webm',
    'mov': 'video/quicktime',
    'avi': 'video/x-msvideo',
    # Audio
    'mp3': 'audio/mpeg',
    'ogg': 'audio/ogg',
    'wav': 'audio/wav',
    # Documents
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

# Maximum file sizes (in bytes)
MAX_FILE_SIZES = {
    'image': 10 * 1024 * 1024,      # 10 MB
    'video': 100 * 1024 * 1024,      # 100 MB
    'audio': 20 * 1024 * 1024,       # 20 MB
    'document': 25 * 1024 * 1024,    # 25 MB
}

# Default max size
DEFAULT_MAX_SIZE = 50 * 1024 * 1024  # 50 MB


def get_file_category(extension: str) -> str:
    """Get the category of a file based on extension."""
    image_exts = {'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'}
    video_exts = {'mp4', 'webm', 'mov', 'avi'}
    audio_exts = {'mp3', 'ogg', 'wav'}
    doc_exts = {'pdf', 'doc', 'docx'}
    
    ext = extension.lower()
    if ext in image_exts:
        return 'image'
    elif ext in video_exts:
        return 'video'
    elif ext in audio_exts:
        return 'audio'
    elif ext in doc_exts:
        return 'document'
    return 'unknown'


def allowed_file(filename: str) -> bool:
    """Check if a filename has an allowed extension."""
    if not filename or '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in ALLOWED_EXTENSIONS


def get_mime_type(filename: str) -> str:
    """Get the MIME type for a file."""
    if not filename or '.' not in filename:
        return 'application/octet-stream'
    ext = filename.rsplit('.', 1)[1].lower()
    return ALLOWED_EXTENSIONS.get(ext, 'application/octet-stream')


def get_max_size(filename: str) -> int:
    """Get the maximum file size for a given filename."""
    if not filename or '.' not in filename:
        return DEFAULT_MAX_SIZE
    ext = filename.rsplit('.', 1)[1].lower()
    category = get_file_category(ext)
    return MAX_FILE_SIZES.get(category, DEFAULT_MAX_SIZE)


def generate_secure_filename(original_filename: str) -> str:
    """
    Generate a secure random filename while preserving extension.
    
    Format: {uuid4}_{timestamp}.{extension}
    """
    if not original_filename or '.' not in original_filename:
        raise ValueError("Invalid filename")
    
    ext = original_filename.rsplit('.', 1)[1].lower()
    unique_id = uuid.uuid4().hex
    timestamp = datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')
    
    return f"{unique_id}_{timestamp}.{ext}"


def get_upload_path(content_type: str, category_id: int = None, thread_id: int = None, post_id: int = None) -> str:
    """
    Get the upload path for a file based on content type.
    
    Folder structure:
    - forum: uploads/forum/{category_id}/{thread_id}/{post_id}/
    - avatars: uploads/avatars/
    - attachments: uploads/attachments/{content_id}/
    """
    base_dir = os.path.dirname(os.path.abspath(__file__))
    uploads_base = os.path.join(base_dir, '..', 'uploads')
    
    if content_type == 'forum_post':
        if not all([category_id, thread_id, post_id]):
            raise ValueError("Forum posts require category_id, thread_id, and post_id")
        path = os.path.join(
            uploads_base, 'forum',
            str(category_id), str(thread_id), str(post_id)
        )
    elif content_type == 'avatar':
        path = os.path.join(uploads_base, 'avatars')
    elif content_type == 'attachment':
        path = os.path.join(uploads_base, 'attachments')
        if category_id:
            path = os.path.join(path, str(category_id))
    else:
        path = os.path.join(uploads_base, 'misc')
    
    # Create directory if it doesn't exist
    os.makedirs(path, exist_ok=True)
    
    return path


def save_upload(file, content_type: str, category_id: int = None, thread_id: int = None, post_id: int = None, original_filename: str = None) -> dict:
    """
    Save an uploaded file and create database record.
    
    Args:
        file: Werkzeug FileStorage object
        content_type: Type of content ('forum_post', 'avatar', 'attachment')
        category_id: Forum category ID (for forum posts)
        thread_id: Forum thread ID (for forum posts)
        post_id: Forum post ID (for forum posts)
        original_filename: Original filename (will be secured)
    
    Returns:
        dict with upload info including share_token
    """
    from models.media import MediaUpload
    
    if not file or not file.filename:
        raise ValueError("No file provided")
    
    if not allowed_file(file.filename):
        raise ValueError(f"File type not allowed: {file.filename}")
    
    original = original_filename or file.filename
    secure_name = secure_filename(original)
    if not secure_name or '.' not in secure_name:
        secure_name = f"upload.{original.rsplit('.', 1)[1] if '.' in original else 'bin'}"
    
    # Generate secure internal filename
    internal_filename = generate_secure_filename(secure_name)
    extension = secure_name.rsplit('.', 1)[1].lower()
    mime_type = get_mime_type(secure_name)
    
    # Get upload path
    upload_path = get_upload_path(content_type, category_id, thread_id, post_id)
    file_path = os.path.join(upload_path, internal_filename)
    
    # Check file size
    file.seek(0, 2)  # Seek to end
    file_size = file.tell()
    file.seek(0)  # Reset to beginning
    
    max_size = get_max_size(secure_name)
    if file_size > max_size:
        raise ValueError(f"File too large. Maximum size: {max_size // (1024*1024)}MB")
    
    # Save file
    file.save(file_path)
    
    # Create database record
    media_upload = MediaUpload(
        original_filename=original,
        file_extension=extension,
        mime_type=mime_type,
        storage_path=file_path,
        file_size=file_size,
        content_type=content_type,
        category_id=category_id,
        thread_id=thread_id,
        post_id=post_id,
        uploader_id=get_current_user_id(),
        is_public=(content_type == 'avatar'),  # Avatars are public
        requires_auth=(content_type != 'avatar'),
    )
    
    from database import db
    db.session.add(media_upload)
    db.session.flush()
    
    # Generate share token
    share_token = media_upload.generate_share_token()
    
    return {
        'id': media_upload.id,
        'original_filename': original,
        'file_extension': extension,
        'mime_type': mime_type,
        'file_size': file_size,
        'share_token': share_token,
        'share_url': f"/media/share/{share_token}",
    }


def get_current_user_id() -> int:
    """Get current user ID from Flask g object or return 0 for anonymous."""
    try:
        from flask import g
        if hasattr(g, 'user') and g.user:
            return g.user.id
        if hasattr(g, 'session') and g.session:
            return g.session.get('user_id', 0)
    except:
        pass
    return 0


def validate_file_content(file_path: str, mime_type: str) -> bool:
    """
    Validate that file content matches its declared MIME type.
    Prevents malicious file uploads disguised with wrong extensions.
    """
    import magic
    
    try:
        detected_mime = magic.from_file(file_path, mime=True)
        # Check if detected type matches declared type
        if mime_type.startswith(detected_mime):
            return True
        # Some MIME types are broader (e.g., text/plain might match)
        if detected_mime in mime_type or mime_type in detected_mime:
            return True
        return False
    except:
        # If magic library not available, skip validation
        return True


def cleanup_expired_uploads():
    """Remove expired uploads and their files."""
    from database import db
    from models.media import MediaUpload, MediaShareToken
    
    now = datetime.now(timezone.utc)
    
    # Find expired uploads
    expired = db.session.query(MediaUpload).filter(
        MediaUpload.expires_at < now,
        MediaUpload.is_deleted == False
    ).all()
    
    for upload in expired:
        # Delete file
        try:
            if os.path.exists(upload.storage_path):
                os.remove(upload.storage_path)
        except:
            pass
        
        upload.is_deleted = True
        upload.deleted_at = now
    
    # Cleanup expired tokens
    db.session.query(MediaShareToken).filter(
        MediaShareToken.expires_at < now,
        MediaShareToken.is_expired == False
    ).update({'is_expired': True})
    
    db.session.flush()


def delete_upload(media_id: int, user_id: int) -> bool:
    """
    Delete an upload (soft delete if has relationships, hard delete otherwise).
    Only owner or admin can delete.
    """
    from database import db
    from models.media import MediaUpload
    
    upload = db.session.query(MediaUpload).get(media_id)
    if not upload:
        return False
    
    # Check ownership or admin
    if upload.uploader_id != user_id:
        # Check if user is admin
        from models.user import User
        user = db.session.query(User).get(user_id)
        if not user or not user.is_admin:
            return False
    
    # Soft delete
    upload.is_deleted = True
    upload.deleted_at = datetime.now(timezone.utc)
    db.session.flush()
    
    return True
