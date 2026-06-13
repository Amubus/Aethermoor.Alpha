#!/usr/bin/env python3
"""
Fix missing SQLAlchemy imports in all model files.
Run this from the backend folder: python fix_imports.py
"""

import os
import re

MODELS_DIR = os.path.dirname(os.path.abspath(__file__))

# Standard imports needed
COMMON_IMPORTS = ['Column', 'Integer', 'String', 'Float', 'Boolean', 'DateTime', 'Text', 'JSON', 'ForeignKey', 'Index']

def fix_imports(file_path):
    with open(file_path, 'r') as f:
        content = f.read()
    
    # Find the sqlalchemy import line
    match = re.search(r'from sqlalchemy import (.+)', content)
    if not match:
        return False
    
    current_imports = set(match.group(1).replace(' ', '').split(','))
    
    # Check if any common import is missing but used
    needed = set()
    for imp in COMMON_IMPORTS:
        if imp in current_imports:
            continue
        # Check if this import is actually used in the file
        if re.search(rf'\b{imp}\b', content):
            needed.add(imp)
    
    if not needed:
        return False
    
    # Build new import line
    all_imports = sorted(current_imports | needed)
    new_import_line = f"from sqlalchemy import {', '.join(all_imports)}"
    
    # Replace the import line
    new_content = re.sub(r'from sqlalchemy import .+', new_import_line, content)
    
    with open(file_path, 'w') as f:
        f.write(new_content)
    
    print(f"Fixed: {os.path.basename(file_path)}")
    return True

def main():
    print("Fixing SQLAlchemy imports in model files...")
    
    fixed_count = 0
    for filename in os.listdir(MODELS_DIR):
        if filename.endswith('.py') and filename != '__init__.py':
            filepath = os.path.join(MODELS_DIR, filename)
            if fix_imports(filepath):
                fixed_count += 1
    
    if fixed_count:
        print(f"\nFixed {fixed_count} file(s).")
    else:
        print("\nNo files needed fixing.")

if __name__ == '__main__':
    main()
