"""
Verify admin user and sessions - debug version
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from database import db

app = create_app()

with app.app_context():
    from sqlalchemy import text
    
    with db.engine.connect() as conn:
        # Check ALL users
        result = conn.execute(text("SELECT id, username, is_admin, admin_level, is_active FROM users"))
        print("=== All Users ===")
        for row in result:
            print(f"  id={row[0]}, username={row[1]}, is_admin={row[2]}, admin_level={row[3]}, is_active={row[4]}")
        
        # Check sessions
        result = conn.execute(text("SELECT token, user_id, is_valid FROM sessions"))
        print(f"\n=== Sessions: {result.rowcount} ===")
        for row in result:
            print(f"  Token: {row[0][:30]}..., User: {row[1]}, Valid: {row[2]}")