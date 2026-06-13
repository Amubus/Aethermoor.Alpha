"""
Check database paths
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app

app = create_app()

print(f"Instance path: {app.instance_path}")
print(f"Database URI: {app.config.get('SQLALCHEMY_DATABASE_URI', 'mysql://localhost/aethermoor')}")

db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', 'mysql://localhost/aethermoor')
print(f"Database type: {'MySQL' if not db_uri.startswith('sqlite') else 'SQLite'}")