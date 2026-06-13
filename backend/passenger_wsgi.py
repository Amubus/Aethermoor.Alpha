"""
Aethermoor - Passenger WSGI Entry Point
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from app import create_app
    application = create_app()
except Exception as e:
    import sys
    sys.stderr.write(f"ERROR importing app: {e}\n")
    sys.stderr.flush()
    raise