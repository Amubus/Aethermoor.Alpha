"""
Check sessions in database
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
        # Count sessions
        result = conn.execute(text("SELECT COUNT(*) FROM sessions"))
        count = result.fetchone()[0]
        print(f"Total sessions in DB: {count}")
        
        # Show all sessions
        result = conn.execute(text("SELECT token, user_id, is_valid FROM sessions"))
        for row in result:
            print(f"  Token: {row[0][:30]}..., User: {row[1]}, Valid: {row[2]}")
        
        # Try to find a specific token (use one from login)
        print("\nTrying to query a specific token format:")
        result = conn.execute(text("SELECT token FROM sessions LIMIT 1"))
        token_row = result.fetchone()
        if token_row:
            token = token_row[0]
            print(f"Found token: {token[:30]}...")
            result2 = conn.execute(text("SELECT token, user_id, is_valid FROM sessions WHERE token = :token"), {"token": token})
            row = result2.fetchone()
            print(f"Direct query result: {row}")
        else:
            print("No tokens found in database!")