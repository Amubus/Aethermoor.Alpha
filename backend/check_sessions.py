"""
Check if sessions table exists and has data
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
        result = conn.execute(text("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = DATABASE() AND table_name = 'sessions'
        """))
        table_exists = result.fetchone() is not None
        print(f"Sessions table exists: {table_exists}")
        
        if table_exists:
            result = conn.execute(text("SELECT COUNT(*) FROM sessions"))
            count = result.fetchone()[0]
            print(f"Total sessions: {count}")
            
            result = conn.execute(text("SELECT token, user_id, is_valid FROM sessions LIMIT 5"))
            for row in result:
                print(f"  Token: {row[0][:30]}..., User: {row[1]}, Valid: {row[2]}")