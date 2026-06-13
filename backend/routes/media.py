"""
Aethermoor - Media Routes

Handles file uploads, share links, and secure media serving.
All media access is via share tokens - NO direct file access.
"""

from flask import Blueprint, request, jsonify, send_file, abort, g
from werkzeug.utils import secure_filename
import os

from utils.security import require_auth, rate_limit
from utils.error_handler import ValidationError, NotFoundError
from utils.media import (
    allowed_file, save_upload, get_file_category,
    ALLOWED_EXTENSIONS, MAX_FILE_SIZES, DEFAULT_MAX_SIZE
)
from database import db
from models.media import MediaUpload, MediaShareToken

media_bp = Blueprint("media", __name__)


@media_bp.route("/api/media/upload", methods=["POST"])
@require_auth
@rate_limit(key="media_upload", limit=20, window=60)
def upload_media():
    """
    Upload a media file.
    
    Form data:
    - file: The file to upload
    - content_type: Type of content ('forum_post', 'avatar', 'attachment')
    - category_id: Forum category ID (for forum posts)
    - thread_id: Forum thread ID (for forum posts)
    - post_id: Forum post ID (for forum posts)
    """
    if 'file' not in request.files:
        raise ValidationError("No file provided")
    
    file = request.files['file']
    if not file.filename:
        raise ValidationError("No file selected")
    
    content_type = request.form.get('content_type', 'attachment')
    category_id = request.form.get('category_id', type=int)
    thread_id = request.form.get('thread_id', type=int)
    post_id = request.form.get('post_id', type=int)
    
    try:
        result = save_upload(
            file=file,
            content_type=content_type,
            category_id=category_id,
            thread_id=thread_id,
            post_id=post_id,
        )
        
        return jsonify({
            'success': True,
            'media': result,
        })
    
    except ValueError as e:
        raise ValidationError(str(e))


@media_bp.route("/api/media/upload/forum/<int:category_id>/<int:thread_id>/<int:post_id>", methods=["POST"])
@require_auth
@rate_limit(key="forum_upload", limit=10, window=60)
def upload_forum_media(category_id, thread_id, post_id):
    """Upload media attached to a specific forum post."""
    if 'file' not in request.files:
        raise ValidationError("No file provided")
    
    file = request.files['file']
    if not file.filename:
        raise ValidationError("No file selected")
    
    # Validate file type
    if not allowed_file(file.filename):
        raise ValidationError(f"File type not allowed. Allowed: {', '.join(ALLOWED_EXTENSIONS.keys())}")
    
    try:
        result = save_upload(
            file=file,
            content_type='forum_post',
            category_id=category_id,
            thread_id=thread_id,
            post_id=post_id,
        )
        
        return jsonify({
            'success': True,
            'media': result,
        })
    
    except ValueError as e:
        raise ValidationError(str(e))


@media_bp.route("/api/media/upload/avatar", methods=["POST"])
@require_auth
@rate_limit(key="avatar_upload", limit=5, window=60)
def upload_avatar():
    """Upload user avatar image."""
    if 'file' not in request.files:
        raise ValidationError("No file provided")
    
    file = request.files['file']
    if not file.filename:
        raise ValidationError("No file selected")
    
    # Validate file is an image
    if not allowed_file(file.filename):
        raise ValidationError("Invalid file type for avatar")
    
    category = get_file_category(file.filename.rsplit('.', 1)[1].lower())
    if category != 'image':
        raise ValidationError("Avatar must be an image")
    
    try:
        result = save_upload(
            file=file,
            content_type='avatar',
            category_id=g.user.id,  # Use user ID as category for avatars
        )
        
        return jsonify({
            'success': True,
            'media': result,
        })
    
    except ValueError as e:
        raise ValidationError(str(e))


@media_bp.route("/media/share/<string:token>")
def view_shared_media(token):
    """
    View shared media via token.
    
    This is the ONLY way to access media files - via share token.
    Tokens can be single-use or multi-use, with optional expiration.
    """
    share_token = db.session.query(MediaShareToken).filter_by(token=token).first()
    
    if not share_token:
        abort(404, description="Share link not found")
    
    if not share_token.is_valid():
        abort(410, description="Share link has expired or been used")
    
    media = db.session.query(MediaUpload).get(share_token.media_id)
    
    if not media or media.is_deleted:
        abort(404, description="Media not found")
    
    # Mark token as used (if single-use)
    share_token.mark_used(request.remote_addr)
    db.session.flush()
    
    # Security headers to prevent embedding and direct access
    response = send_file(
        media.storage_path,
        mimetype=media.mime_type,
        as_attachment=False,
        download_name=media.original_filename,
    )
    
    # Prevent caching and embedding
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, private'
    response.headers['Pragma'] = 'no-cache'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Content-Disposition'] = f'inline; filename="{media.original_filename}"'
    
    # Prevent clickjacking - only allow embedding on same origin
    response.headers['X-Frame-Options'] = 'SAMEORIGIN'
    response.headers['Content-Security-Policy'] = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'"
    
    return response


@media_bp.route("/api/media/share/create", methods=["POST"])
@require_auth
@rate_limit(key="share_create", limit=30, window=60)
def create_share_link():
    """
    Create a share link for existing media.
    
    Body:
    - media_id: ID of the media to share
    - expires_hours: Hours until expiration (default 168 = 7 days)
    - is_single_use: Whether link is single-use (default False)
    """
    data = request.get_json()
    
    media_id = data.get('media_id')
    if not media_id:
        raise ValidationError("media_id is required")
    
    media = db.session.query(MediaUpload).get(media_id)
    if not media:
        raise NotFoundError("Media not found")
    
    # Check ownership
    if media.uploader_id != g.user.id and not g.user.is_admin:
        raise AuthorizationError("You don't have permission to share this media")
    
    expires_hours = data.get('expires_hours', 168)
    is_single_use = data.get('is_single_use', False)
    
    # Create new token
    token = media.generate_share_token(expires_hours=expires_hours)
    
    # Update token properties
    share_token = db.session.query(MediaShareToken).filter_by(token=token).first()
    if share_token:
        share_token.is_single_use = is_single_use
        if is_single_use:
            share_token.max_uses = 1
        db.session.flush()
    
    return jsonify({
        'success': True,
        'share_token': token,
        'share_url': f"/media/share/{token}",
        'expires_at': share_token.expires_at.isoformat() if share_token.expires_at else None,
    })


@media_bp.route("/api/media/share/revoke", methods=["POST"])
@require_auth
def revoke_share_link():
    """Revoke a share link immediately."""
    data = request.get_json()
    
    token = data.get('token')
    if not token:
        raise ValidationError("token is required")
    
    share_token = db.session.query(MediaShareToken).filter_by(token=token).first()
    if not share_token:
        raise NotFoundError("Share link not found")
    
    # Check ownership or admin
    if share_token.created_by_id != g.user.id and not g.user.is_admin:
        raise AuthorizationError("You don't have permission to revoke this link")
    
    share_token.revoke()
    db.session.flush()
    
    return jsonify({
        'success': True,
        'message': 'Share link revoked',
    })


@media_bp.route("/api/media/my-uploads", methods=["GET"])
@require_auth
def my_uploads():
    """Get list of current user's uploads."""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    
    uploads = db.session.query(MediaUpload).filter_by(
        uploader_id=g.user.id,
        is_deleted=False
    ).order_by(MediaUpload.created_at.desc()).all()
    
    # Paginate manually
    total = len(uploads)
    start = (page - 1) * per_page
    end = start + per_page
    paginated = uploads[start:end]
    
    return jsonify({
        'success': True,
        'uploads': [u.to_dict() for u in paginated],
        'pagination': {
            'page': page,
            'per_page': per_page,
            'total': total,
            'pages': (total + per_page - 1) // per_page,
        },
    })


@media_bp.route("/api/media/delete/<int:media_id>", methods=["DELETE"])
@require_auth
def delete_media(media_id):
    """Delete an upload."""
    success = delete_upload(media_id, g.user.id)
    
    if not success:
        raise NotFoundError("Media not found or access denied")
    
    return jsonify({
        'success': True,
        'message': 'Media deleted',
    })


@media_bp.route("/api/media/<int:media_id>", methods=["GET"])
@require_auth
def get_media_info(media_id):
    """Get info about a media upload."""
    media = db.session.query(MediaUpload).get(media_id)
    
    if not media:
        raise NotFoundError("Media not found")
    
    # Check access
    if media.uploader_id != g.user.id and not g.user.is_admin:
        # Check if user is the author of the related content
        if media.content_type == 'forum_post' and not media.post_id:
            raise NotFoundError("Media not found")
    
    return jsonify({
        'success': True,
        'media': media.to_dict(),
    })


@media_bp.route("/api/media/info", methods=["GET"])
def get_media_info_by_url():
    """Get media info by share URL (for preview)."""
    token = request.args.get('token')
    if not token:
        raise ValidationError("token is required")
    
    share_token = db.session.query(MediaShareToken).filter_by(token=token).first()
    if not share_token or not share_token.is_valid():
        raise NotFoundError("Share link not found or expired")
    
    media = db.session.query(MediaUpload).get(share_token.media_id)
    if not media or media.is_deleted:
        raise NotFoundError("Media not found")
    
    return jsonify({
        'success': True,
        'media': {
            'id': media.id,
            'original_filename': media.original_filename,
            'mime_type': media.mime_type,
            'file_size': media.file_size,
            'created_at': media.created_at.isoformat() if media.created_at else None,
        },
        'token_info': share_token.to_dict(),
    })


# AuthorizationError helper
from utils.error_handler import AuthorizationError
