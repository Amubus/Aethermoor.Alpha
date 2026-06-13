"""
Aethermoor - URL Utilities

Provides dynamic URL generation that automatically detects the current server host.
This ensures all generated URLs work regardless of IP changes or domain configuration.
"""

from flask import request, url_for as flask_url_for
import os


def get_current_host():
    """
    Get the current host from the request headers.
    Detects the correct protocol (http/https), host, and port.
    
    Returns:
        tuple: (scheme, host, port) e.g., ("https", "www.aethermoor.co.za", 443)
    """
    # Check for reverse proxy headers first
    if request.headers.get('X-Forwarded-Proto'):
        scheme = request.headers.get('X-Forwarded-Proto').split(',')[0].strip()
    else:
        scheme = request.scheme
    
    host = request.headers.get('X-Forwarded-Host', request.headers.get('Host', ''))
    
    # Parse host and port
    if ':' in host:
        host, port = host.split(':', 1)
        port = int(port)
    else:
        port = 443 if scheme == 'https' else 80
    
    return scheme, host, port


def get_base_url():
    """
    Get the base URL for the current request.
    This will be something like https://www.aethermoor.co.za or http://192.168.1.1:5000
    
    Returns:
        str: Full base URL with protocol and host
    """
    scheme, host, port = get_current_host()
    
    if port in (80, 443):
        return f"{scheme}://{host}"
    else:
        return f"{scheme}://{host}:{port}"


def get_api_url():
    """Get the API base URL."""
    base = get_base_url()
    return f"{base}/api"


def get_website_url():
    """Get the website base URL."""
    base = get_base_url()
    return f"{base}/website"


def get_admin_url():
    """Get the admin panel URL."""
    base = get_base_url()
    return f"{base}/admin"


def get_game_url():
    """Get the game client URL."""
    base = get_base_url()
    return f"{base}/game"


def url_for(endpoint, **values):
    """
    Flask's url_for but with dynamic host detection.
    Use this instead of Flask's url_for when generating URLs for API responses.
    
    Example:
        url_for('game_api.game_page') -> 'http://www.aethermoor.co.za/game'
    """
    return flask_url_for(endpoint, **values)


def build_url(path):
    """
    Build a full URL from a path, automatically using the current host.
    
    Example:
        build_url('/api/character/1') -> 'http://www.aethermoor.co.za/api/character/1'
    """
    base = get_base_url()
    path = path.lstrip('/')
    return f"{base}/{path}"


def get_cors_origins():
    """
    Get CORS allowed origins dynamically.
    Returns a list of allowed origins based on current host and configured domains.
    """
    from config import get_config
    config = get_config()
    
    origins = ["*"]  # Default allow all for development
    
    # In production, be more restrictive
    if not config.DEBUG:
        scheme, host, port = get_current_host()
        origins = [
            f"{scheme}://{host}",
            f"{scheme}://{host}:{port}",
        ]
        
        # Also add the configured preferred domain
        if config.PREFERRED_DOMAIN:
            origins.append(f"https://{config.PREFERRED_DOMAIN}")
            origins.append(f"http://{config.PREFERRED_DOMAIN}")
    
    return origins
