"""
Fix admin user - set is_admin=True for the first user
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
            print(f"  - {u.username} (email: {u.email}, is_admin: {u.is_admin})")
        
        user = session.query(User).filter_by(username='admin').first()
        if user:
            user.is_admin = True
            user.is_active = True
            user.admin_level = 3
            session.commit()
            print(f"Fixed admin user: {user.username}, is_admin={user.is_admin}, is_active={user.is_active}")
        else:
            print("User 'admin' not found!")