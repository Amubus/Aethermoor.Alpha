"""
List all users in database
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from database import db

app = create_app()

with app.app_context():
    from models.user import User
    
    with db.session_context() as session:
        users = session.query(User).all()
        print(f"Total users: {len(users)}")
        for u in users:
            print(f"  - {u.username} (email: {u.email}, is_admin: {u.is_admin}, is_active: {u.is_active})")