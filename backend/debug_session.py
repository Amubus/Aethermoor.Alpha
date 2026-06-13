"""
Debug session and auth flow
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from database import db
from utils.security import create_session, get_session, _session_store

app = create_app()

with app.app_context():
    from models.user import User
    
    # Check session store
    print("=== Session Store ===")
    print(f"Keys in session store: {len(_session_store)}")
    for k, v in _session_store.items():
        print(f"  {k[:20]}... -> user_id={v.get('user_id')}")
    
    # Create a test session
    print("\n=== Creating test session for admin user ===")
    session_token = create_session(user_id=1, ip_address="127.0.0.1", user_agent="debug")
    print(f"Token: {session_token['token']}")
    print(f"User ID: {session_token['user_id']}")
    
    # Retrieve the session
    print("\n=== Retrieving session ===")
    retrieved = get_session(session_token['token'])
    print(f"Retrieved session user_id: {retrieved['user_id'] if retrieved else None}")
    
    # Query the user directly via db.session (like require_admin does)
    print("\n=== Querying user via db.session (no context) ===")
    try:
        user = db.session.query(User).filter_by(id=1).first()
        if user:
            print(f"User found: {user.username}")
            print(f"is_admin: {user.is_admin}, type: {type(user.is_admin)}")
            print(f"admin_level: {user.admin_level}, type: {type(user.admin_level)}")
            print(f"is_active: {user.is_active}")
        else:
            print("User not found!")
    except Exception as e:
        print(f"Error: {e}")
    
    # Check admin_level >= 1
    print("\n=== Admin check ===")
    user = db.session.query(User).filter_by(id=1).first()
    if user:
        level_required = 1
        print(f"user.is_admin: {user.is_admin}")
        print(f"user.admin_level: {user.admin_level} >= {level_required}?")
        print(f"Result: {user.is_admin and user.admin_level >= level_required}")