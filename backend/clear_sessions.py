"""
Clear all sessions to force fresh login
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
        result = conn.execute(text("DELETE FROM sessions"))
        conn.commit()
        print(f"Deleted {result.rowcount} sessions")