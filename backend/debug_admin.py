"""
Debug admin user permissions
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
        user = session.query(User).filter_by(username='admin').first()
        if user:
            print(f"Username: {user.username}")
            print(f"is_admin: {user.is_admin}")
            print(f"admin_level: {user.admin_level}")
            print(f"is_active: {user.is_active}")
            print(f"user.id: {user.id}")
        else:
            print("Admin user not found!")