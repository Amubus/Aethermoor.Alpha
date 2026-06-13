#!/usr/bin/env python3
"""
Aethermoor Character Sprite Generator

Generates base class character sprites as PNG files.
Run this script to create character class sprites for the game.

Usage:
    python3 generate_sprites.py

Output:
    frontend/assets/sprites/classes/*.png
"""

import os
import sys
from PIL import Image, ImageDraw
import math

# Configuration
SPRITE_SIZE = 32
SPRITE_SCALE = 4  # Scale up for better visibility
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'assets', 'sprites', 'classes')

# Ensure output directory exists
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Character class configurations
CLASS_CONFIGS = {
    'warrior': {
        'name': 'Warrior',
        'primary_color': '#8b4513',  # Brown armor
        'secondary_color': '#cd853f',  # Light brown
        'accent_color': '#ffd700',    # Gold trim
        'weapon_color': '#c0c0c0',    # Silver sword
        'height_mod': 1.0,
        'build': 'bulky',
        'features': ['shoulder_pads', 'sword', 'shield']
    },
    'mage': {
        'name': 'Mage',
        'primary_color': '#4a4a6b',   # Dark purple robe
        'secondary_color': '#9b59b6', # Purple trim
        'accent_color': '#3498db',    # Blue magical glow
        'weapon_color': '#8b4513',    # Wooden staff
        'height_mod': 1.05,
        'build': 'slender',
        'features': ['robe', 'staff', 'hat']
    },
    'rogue': {
        'name': 'Rogue',
        'primary_color': '#2c3e50',   # Dark grey
        'secondary_color': '#1a252f', # Darker grey
        'accent_color': '#e74c3c',    # Red accent
        'weapon_color': '#b8860b',    # Bronze daggers
        'height_mod': 0.95,
        'build': 'slim',
        'features': ['hood', 'dual_daggers', 'cloak']
    },
    'ranger': {
        'name': 'Ranger',
        'primary_color': '#228b22',   # Forest green
        'secondary_color': '#32cd32', # Light green
        'accent_color': '#8b4513',    # Brown leather
        'weapon_color': '#8b4513',    # Wooden bow
        'height_mod': 1.0,
        'build': 'athletic',
        'features': ['cloak', 'bow', 'quiver']
    },
    'paladin': {
        'name': 'Paladin',
        'primary_color': '#f1c40f',   # Gold armor
        'secondary_color': '#ffffff', # White tabard
        'accent_color': '#e74c3c',    # Red cross
        'weapon_color': '#c0c0c0',    # Silver sword
        'height_mod': 1.02,
        'build': 'bulky',
        'features': ['plate_armor', 'helmet', 'holy_symbol', 'sword']
    },
    'necromancer': {
        'name': 'Necromancer',
        'primary_color': '#1a1a2e',   # Very dark blue
        'secondary_color': '#16213e', # Dark blue robe
        'accent_color': '#9b59b6',   # Purple magic
        'weapon_color': '#4a4a4a',    # Bone staff
        'height_mod': 1.0,
        'build': 'slender',
        'features': ['dark_robe', 'skull_staff', 'hood']
    },
    'druid': {
        'name': 'Druid',
        'primary_color': '#27ae60',   # Green
        'secondary_color': '#8b4513', # Brown leather
        'accent_color': '#f39c12',    # Orange leaves
        'weapon_color': '#8b4513',    # Wooden staff
        'height_mod': 0.98,
        'build': 'athletic',
        'features': ['leather_armor', 'staff', 'leaf_symbol']
    },
    'monk': {
        'name': 'Monk',
        'primary_color': '#e74c3c',   # Red robes
        'secondary_color': '#c0392b',  # Darker red
        'accent_color': '#f1c40f',    # Gold headband
        'weapon_color': '#8b4513',    # Bare fists (no weapon)
        'height_mod': 0.97,
        'build': 'slim',
        'features': ['robes', 'headband', 'fists']
    }
}

# Skin tones
SKIN_TONES = ['#f5d0a9', '#d4a574', '#8d5524', '#5c3a21', '#3b2417']

# Hair colors
HAIR_COLORS = ['#090806', '#2c222b', '#71635a', '#b7a69e', '#cabfb1', '#e8d7c7', '#c28569']


def hex_to_rgb(hex_color):
    """Convert hex color to RGB tuple."""
    hex_color = hex_color.lstrip('#')
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


def lighten_color(hex_color, percent):
    """Lighten a hex color by a percentage."""
    r, g, b = hex_to_rgb(hex_color)
    r = min(255, int(r + (255 - r) * percent / 100))
    g = min(255, int(g + (255 - g) * percent / 100))
    b = min(255, int(b + (255 - b) * percent / 100))
    return f'#{r:02x}{g:02x}{b:02x}'


def darken_color(hex_color, percent):
    """Darken a hex color by a percentage."""
    r, g, b = hex_to_rgb(hex_color)
    r = max(0, int(r * (100 - percent) / 100))
    g = max(0, int(g * (100 - percent) / 100))
    b = max(0, int(b * (100 - percent) / 100))
    return f'#{r:02x}{g:02x}{b:02x}'


def draw_pixel_rect(draw, x, y, w, h, color):
    """Draw a rectangle of pixels."""
    for i in range(x, x + w):
        for j in range(y, y + h):
            draw.point((i, j), fill=color)


def draw_character_sprite(class_name, config, skin_color, hair_color, gender='neutral'):
    """Draw a complete character sprite."""
    scale = SPRITE_SCALE
    width = SPRITE_SIZE * scale
    height = int(SPRITE_SIZE * 1.5) * scale
    
    # Create image with transparent background
    img = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Measurements (scaled)
    head_size = 8 * scale
    body_height = 12 * scale
    leg_height = 10 * scale
    
    center_x = width // 2
    head_y = 4 * scale
    body_y = head_y + head_size
    leg_y = body_y + body_height
    
    # Shadow
    shadow_color = (0, 0, 0, 80)
    draw.ellipse([center_x - 10*scale, height - 3*scale, center_x + 10*scale, height], fill=shadow_color)
    
    # Get colors from config
    armor_color = config['primary_color']
    armor_light = lighten_color(armor_color, 20)
    armor_dark = darken_color(armor_color, 20)
    weapon_color = config['weapon_color']
    accent_color = config['accent_color']
    
    # Build affects proportions
    build = config.get('build', 'normal')
    if build == 'bulky':
        body_width = 7 * scale
        arm_offset = 10 * scale
    elif build == 'slim':
        body_width = 5 * scale
        arm_offset = 7 * scale
    else:  # athletic
        body_width = 6 * scale
        arm_offset = 8 * scale
    
    # Height modifier
    height_mod = config.get('height_mod', 1.0)
    
    # Legs
    leg_color = '#2a2a3a'
    leg_width = 3 * scale
    leg_spacing = 2 * scale
    
    # Left leg
    draw_pixel_rect(draw, center_x - leg_width - leg_spacing, leg_y, leg_width, leg_height, leg_color)
    # Right leg
    draw_pixel_rect(draw, center_x + leg_spacing, leg_y, leg_width, leg_height, leg_color)
    
    # Boots
    boot_color = '#3d3d3d'
    boot_height = 3 * scale
    draw_pixel_rect(draw, center_x - leg_width - leg_spacing, leg_y + leg_height - boot_height, leg_width + 2, boot_height, boot_color)
    draw_pixel_rect(draw, center_x + leg_spacing - 1, leg_y + leg_height - boot_height, leg_width + 2, boot_height, boot_color)
    
    # Body
    body_x = center_x - body_width // 2
    draw_pixel_rect(draw, body_x, body_y, body_width, body_height, armor_color)
    
    # Armor details
    draw_pixel_rect(draw, body_x + 1*scale, body_y + 2*scale, body_width - 2*scale, 2*scale, armor_light)
    draw_pixel_rect(draw, center_x - 1*scale, body_y, 2*scale, body_height, armor_dark)
    
    # Class-specific body features
    features = config.get('features', [])
    
    if 'shoulder_pads' in features or 'plate_armor' in features:
        # Shoulder pads
        pad_width = 4 * scale
        pad_height = 3 * scale
        draw_pixel_rect(draw, body_x - pad_width, body_y - 1*scale, pad_width, pad_height, accent_color)
        draw_pixel_rect(draw, body_x + body_width, body_y - 1*scale, pad_width, pad_height, accent_color)
    
    if 'robe' in features or 'dark_robe' in features:
        # Robe extends down
        robe_extend = 4 * scale
        draw_pixel_rect(draw, body_x - 1*scale, body_y + body_height, body_width + 2*scale, robe_extend, armor_dark)
        # Robe trim
        draw_pixel_rect(draw, body_x - 1*scale, body_y + body_height + robe_extend - 2*scale, body_width + 2*scale, 2*scale, config['secondary_color'])
    
    if 'cloak' in features:
        # Cloak back
        cloak_color = darken_color(armor_color, 30)
        draw_pixel_rect(draw, body_x - 3*scale, body_y, 3*scale, body_height + 4*scale, cloak_color)
        draw_pixel_rect(draw, body_x + body_width, body_y, 3*scale, body_height + 4*scale, cloak_color)
    
    if 'leather_armor' in features:
        # Leather straps
        strap_color = config['secondary_color']
        draw_pixel_rect(draw, body_x + 1*scale, body_y + 3*scale, 2*scale, 6*scale, strap_color)
        draw_pixel_rect(draw, body_x + body_width - 3*scale, body_y + 3*scale, 2*scale, 6*scale, strap_color)
    
    # Arms
    arm_width = 3 * scale
    arm_length = 8 * scale
    
    # Left arm
    draw_pixel_rect(draw, body_x - arm_width - 2*scale, body_y + 2*scale, arm_width, arm_length, skin_color)
    # Right arm  
    draw_pixel_rect(draw, body_x + body_width + 2*scale, body_y + 2*scale, arm_width, arm_length, skin_color)
    
    # Class-specific arm features
    if 'shield' in features:
        shield_color = accent_color
        shield_size = 8 * scale
        draw_pixel_rect(draw, body_x - arm_width - 2*scale - shield_size, body_y + 1*scale, shield_size, shield_size + 2*scale, shield_color)
        # Shield cross
        draw_pixel_rect(draw, body_x - arm_width - 2*scale - shield_size + shield_size//2 - 1*scale, body_y + 3*scale, 2*scale, shield_size - 2*scale, '#e74c3c')
        draw_pixel_rect(draw, body_x - arm_width - 2*scale - shield_size + 2*scale, body_y + shield_size//2, shield_size - 4*scale, 2*scale, '#e74c3c')
    
    if 'dual_daggers' in features:
        dagger_color = weapon_color
        dagger_width = 2 * scale
        dagger_length = 6 * scale
        # Left dagger
        draw_pixel_rect(draw, body_x - arm_width - 2*scale - dagger_width - 1*scale, body_y + 6*scale, dagger_width, dagger_length, dagger_color)
        # Right dagger  
        draw_pixel_rect(draw, body_x + body_width + 2*scale + 1*scale, body_y + 6*scale, dagger_width, dagger_length, dagger_color)
    
    if 'fists' in features:
        # Larger fists for monk
        fist_size = 4 * scale
        draw_pixel_rect(draw, body_x - arm_width - 2*scale - 1*scale, body_y + arm_length, fist_size, fist_size, skin_color)
        draw_pixel_rect(draw, body_x + body_width + 2*scale - 2*scale, body_y + arm_length, fist_size, fist_size, skin_color)
    
    # Weapon
    if 'sword' in features or 'plate_armor' in features:
        # Sword
        sword_color = weapon_color
        sword_width = 2 * scale
        sword_length = 14 * scale
        # Blade
        draw_pixel_rect(draw, center_x + body_width//2 + 3*scale, body_y - 2*scale, sword_width, sword_length, sword_color)
        # Guard
        draw_pixel_rect(draw, center_x + body_width//2 + 1*scale, body_y + body_height//2, sword_width + 2*scale, 2*scale, accent_color)
        # Pommel
        draw_pixel_rect(draw, center_x + body_width//2 + 2*scale, body_y - 4*scale, sword_width - 1*scale, 2*scale, accent_color)
    
    if 'staff' in features or 'skull_staff' in features:
        # Staff
        staff_color = weapon_color
        staff_width = 2 * scale
        staff_length = 18 * scale
        draw_pixel_rect(draw, center_x + body_width//2 + 4*scale, body_y - 6*scale, staff_width, staff_length, staff_color)
        # Orb/top
        orb_color = accent_color
        orb_size = 4 * scale
        draw.ellipse([center_x + body_width//2 + 3*scale, body_y - 6*scale - orb_size, 
                      center_x + body_width//2 + 3*scale + orb_size + 2*scale, body_y - 6*scale + 2*scale], fill=orb_color)
        
        if 'skull_staff' in features:
            # Skull at top
            skull_color = '#ecf0f1'
            skull_size = 4 * scale
            draw_pixel_rect(draw, center_x + body_width//2 + 2*scale, body_y - 5*scale, skull_size, skull_size, skull_color)
            # Eye sockets
            draw_pixel_rect(draw, center_x + body_width//2 + 3*scale, body_y - 4*scale, 1*scale, 1*scale, (0, 0, 0, 255))
            draw_pixel_rect(draw, center_x + body_width//2 + 5*scale, body_y - 4*scale, 1*scale, 1*scale, (0, 0, 0, 255))
    
    if 'bow' in features:
        # Bow on back
        bow_color = weapon_color
        bow_width = 1 * scale
        bow_curve = 6 * scale
        # Vertical bow staff
        draw_pixel_rect(draw, center_x + body_width//2 + 5*scale, body_y - 4*scale, bow_width, body_height + 6*scale, bow_color)
        # Bow curve
        for i in range(bow_curve):
            offset = int(math.sqrt(bow_curve**2 - (bow_curve - i)**2))
            draw.point((center_x + body_width//2 + 5*scale - offset, body_y + i*2), fill=bow_color)
    
    if 'quiver' in features:
        # Quiver on back
        quiver_color = '#8b4513'
        quiver_width = 4 * scale
        quiver_height = 8 * scale
        draw_pixel_rect(draw, center_x - body_width//2 - quiver_width - 2*scale, body_y - 2*scale, quiver_width, quiver_height, quiver_color)
        # Arrows
        arrow_color = '#8b7355'
        for i in range(3):
            draw_pixel_rect(draw, center_x - body_width//2 - quiver_width + 1*scale + i*scale, body_y - 6*scale, 1*scale, 6*scale, arrow_color)
    
    # Head
    head_size_mod = int(head_size * height_mod)
    head_x = center_x - head_size_mod // 2
    head_y_mod = head_y + (head_size - head_size_mod) // 2
    draw_pixel_rect(draw, head_x, head_y_mod, head_size_mod, head_size_mod, skin_color)
    
    # Hair
    hair_height = 3 * scale
    draw_pixel_rect(draw, head_x, head_y_mod - 1*scale, head_size_mod, hair_height, hair_color)
    
    # Class-specific head features
    if 'hood' in features or 'dark_robe' in features:
        hood_color = darken_color(armor_color, 20)
        draw_pixel_rect(draw, head_x - 2*scale, head_y_mod - 2*scale, head_size_mod + 4*scale, 4*scale, hood_color)
        # Shadow inside hood
        draw_pixel_rect(draw, head_x, head_y_mod + 2*scale, head_size_mod, 2*scale, (0, 0, 0, 80))
    
    if 'hat' in features:
        hat_color = config['secondary_color']
        hat_width = head_size_mod + 4 * scale
        hat_height = 6 * scale
        # Cone shape
        for i in range(hat_height):
            width_i = hat_width - i * 2
            if width_i > 0:
                draw_pixel_rect(draw, center_x - width_i//2, head_y_mod - hat_height + i*scale, width_i, scale + 1, hat_color)
        # Hat band
        draw_pixel_rect(draw, head_x - 1*scale, head_y_mod - 2*scale, head_size_mod + 2*scale, 2*scale, accent_color)
    
    if 'helmet' in features:
        helmet_color = accent_color
        helmet_height = 6 * scale
        # Main helmet
        draw_pixel_rect(draw, head_x - 1*scale, head_y_mod - 2*scale, head_size_mod + 2*scale, helmet_height, helmet_color)
        # Visor slit
        draw_pixel_rect(draw, head_x + 1*scale, head_y_mod + 2*scale, head_size_mod - 2*scale, 1*scale, (0, 0, 0, 150))
        # Crest
        draw_pixel_rect(draw, center_x - 1*scale, head_y_mod - 5*scale, 2*scale, 3*scale, accent_color)
    
    if 'headband' in features:
        headband_color = accent_color
        draw_pixel_rect(draw, head_x - 1*scale, head_y_mod - 1*scale, head_size_mod + 2*scale, scale, headband_color)
    
    # Eyes
    eye_y = head_y_mod + 3*scale
    eye_size = 1 * scale
    # Left eye
    draw_pixel_rect(draw, center_x - 3*scale, eye_y, eye_size, eye_size + 1, (0, 0, 0, 255))
    # Right eye
    draw_pixel_rect(draw, center_x + 2*scale, eye_y, eye_size, eye_size + 1, (0, 0, 0, 255))
    
    # Class-specific face features
    if 'holy_symbol' in features:
        # Glowing holy symbol on chest
        symbol_color = accent_color
        draw_pixel_rect(draw, center_x - 2*scale, body_y + 4*scale, 4*scale, 4*scale, symbol_color)
        draw_pixel_rect(draw, center_x - 1*scale, body_y + 3*scale, 2*scale, 6*scale, symbol_color)
        draw_pixel_rect(draw, center_x - 3*scale, body_y + 5*scale, 6*scale, 2*scale, symbol_color)
    
    if 'leaf_symbol' in features:
        # Leaf pattern
        leaf_color = accent_color
        draw_pixel_rect(draw, center_x - 2*scale, body_y + 2*scale, 2*scale, 2*scale, leaf_color)
        draw_pixel_rect(draw, center_x + 1*scale, body_y + 2*scale, 2*scale, 2*scale, leaf_color)
        draw_pixel_rect(draw, center_x, body_y + 4*scale, 2*scale, 2*scale, darken_color(leaf_color, 20))
    
    return img


def generate_all_sprites():
    """Generate all character class sprites."""
    print("=" * 50)
    print("Aethermoor Character Sprite Generator")
    print("=" * 50)
    print(f"\nOutput directory: {OUTPUT_DIR}")
    print()
    
    count = 0
    
    for class_name, config in CLASS_CONFIGS.items():
        print(f"Generating {config['name']} sprite...")
        
        # Generate for each skin tone
        for i, skin in enumerate(SKIN_TONES):
            for j, hair in enumerate(HAIR_COLORS[:3]):  # Limit hair colors for brevity
                # Create sprite
                sprite = draw_character_sprite(class_name, config, skin, hair)
                
                # Filename
                filename = f"{class_name}_skin{i}_hair{j}.png"
                filepath = os.path.join(OUTPUT_DIR, filename)
                
                # Save
                sprite.save(filepath, 'PNG', optimize=True)
                count += 1
        
        # Also generate a default sprite (first skin, first hair)
        sprite = draw_character_sprite(class_name, config, SKIN_TONES[0], HAIR_COLORS[0])
        default_filename = f"{class_name}.png"
        default_filepath = os.path.join(OUTPUT_DIR, default_filename)
        sprite.save(default_filepath, 'PNG', optimize=True)
        count += 1
        
        # Generate preview sheet (all skin tones)
        preview_width = len(SKIN_TONES) * (SPRITE_SIZE * SPRITE_SCALE + 10)
        preview_height = SPRITE_SIZE * SPRITE_SCALE * 2
        preview = Image.new('RGBA', (preview_width, preview_height), (0, 0, 0, 0))
        
        for i, skin in enumerate(SKIN_TONES):
            sprite = draw_character_sprite(class_name, config, skin, HAIR_COLORS[0])
            x_offset = i * (SPRITE_SIZE * SPRITE_SCALE + 10)
            preview.paste(sprite, (x_offset, 0), sprite)
        
        preview_filename = f"{class_name}_preview.png"
        preview_filepath = os.path.join(OUTPUT_DIR, preview_filename)
        preview.save(preview_filepath, 'PNG', optimize=True)
        
        print(f"  -> {config['name']} done ({len(SKIN_TONES) * 3 + 1} variants)")
    
    # Generate a sprite sheet with all classes
    print("\nGenerating master sprite sheet...")
    all_classes = list(CLASS_CONFIGS.keys())
    sheet_cols = 4
    sheet_rows = math.ceil(len(all_classes) / sheet_cols)
    sheet_width = sheet_cols * (SPRITE_SIZE * SPRITE_SCALE + 20)
    sheet_height = sheet_rows * (int(SPRITE_SIZE * 1.5) * SPRITE_SCALE + 40)
    
    master_sheet = Image.new('RGBA', (sheet_width, sheet_height), (0, 0, 0, 0))
    
    for i, class_name in enumerate(all_classes):
        config = CLASS_CONFIGS[class_name]
        sprite = draw_character_sprite(class_name, config, SKIN_TONES[0], HAIR_COLORS[0])
        
        col = i % sheet_cols
        row = i // sheet_cols
        x_offset = col * (SPRITE_SIZE * SPRITE_SCALE + 20) + 10
        y_offset = row * (int(SPRITE_SIZE * 1.5) * SPRITE_SCALE + 40) + 10
        
        master_sheet.paste(sprite, (x_offset, y_offset), sprite)
    
    master_filepath = os.path.join(OUTPUT_DIR, 'all_classes.png')
    master_sheet.save(master_filepath, 'PNG', optimize=True)
    
    print(f"\n{'=' * 50}")
    print(f"Generated {count} sprite files!")
    print(f"Master sheet: all_classes.png")
    print(f"{'=' * 50}")
    
    return count


def create_sprite_manifest():
    """Create a JSON manifest of all sprites."""
    import json
    
    manifest = {
        'classes': {},
        'skin_tones': SKIN_TONES,
        'hair_colors': HAIR_COLORS
    }
    
    for class_name, config in CLASS_CONFIGS.items():
        manifest['classes'][class_name] = {
            'name': config['name'],
            'sprite': f'{class_name}.png',
            'preview': f'{class_name}_preview.png',
            'variants': [
                f'{class_name}_skin{i}_hair{j}.png'
                for i in range(len(SKIN_TONES))
                for j in range(min(3, len(HAIR_COLORS)))
            ]
        }
    
    manifest_path = os.path.join(OUTPUT_DIR, 'manifest.json')
    with open(manifest_path, 'w') as f:
        json.dump(manifest, f, indent=2)
    
    print(f"Manifest created: {manifest_path}")


if __name__ == '__main__':
    print(f"Starting sprite generation...")
    print(f"Python version: {sys.version}")
    print()
    
    try:
        count = generate_all_sprites()
        create_sprite_manifest()
        print(f"\nSuccess! {count} sprites generated.")
    except ImportError as e:
        print(f"Error: Pillow library not installed.")
        print(f"Install it with: pip install Pillow")
        print(f"Or: pip3 install Pillow")
        sys.exit(1)
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
