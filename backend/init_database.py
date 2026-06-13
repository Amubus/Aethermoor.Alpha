"""
Initialize Aethermoor Database
Run this once via your hosting panel's script runner to create all tables.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from database import db

app = create_app()

with app.app_context():
    print("Creating all database tables...")
    db.create_all()
    print("Database tables created successfully!")
    print("Database initialization complete!")
