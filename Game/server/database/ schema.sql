-- Database Tables for Fallen Empire ARPG
-- PostgreSQL Schema

-- ============================================
-- USER & ACCOUNT TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    password_salt VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    is_banned BOOLEAN DEFAULT false,
    ban_reason TEXT,
    ban_expires TIMESTAMP,
    ban_by VARCHAR(50),
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS characters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    character_class VARCHAR(50) NOT NULL,
    subclass VARCHAR(50),
    level INTEGER DEFAULT 1,
    experience BIGINT DEFAULT 0,
    strength INTEGER DEFAULT 10,
    dexterity INTEGER DEFAULT 10,
    intelligence INTEGER DEFAULT 10,
    vitality INTEGER DEFAULT 10,
    wisdom INTEGER DEFAULT 10,
    attribute_points INTEGER DEFAULT 0,
    skill_points INTEGER DEFAULT 0,
    current_health INTEGER DEFAULT 100,
    max_health INTEGER DEFAULT 100,
    current_mana INTEGER DEFAULT 50,
    max_mana INTEGER DEFAULT 50,
    ascendancy VARCHAR(50),
    current_zone_id INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- ITEM TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id VARCHAR(100) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    item_type VARCHAR(50) NOT NULL,
    quality VARCHAR(20) NOT NULL,
    level INTEGER DEFAULT 1,
    item_level INTEGER DEFAULT 1,
    required_level INTEGER DEFAULT 1,
    quantity INTEGER DEFAULT 1,
    max_stack INTEGER DEFAULT 1,
    price INTEGER DEFAULT 0,
    is_identified BOOLEAN DEFAULT false,
    is_corrupted BOOLEAN DEFAULT false,
    is_elder BOOLEAN DEFAULT false,
    is_shaper BOOLEAN DEFAULT false,
    is_fractured BOOLEAN DEFAULT false,
    quality_bonus INTEGER DEFAULT 0,
    implicit_stat FLOAT DEFAULT 0,
    prefix_id VARCHAR(100),
    prefix_name VARCHAR(100),
    suffix_id VARCHAR(100),
    suffix_name VARCHAR(100),
    faction_influence VARCHAR(100),
    socket_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS item_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    stat_name VARCHAR(50) NOT NULL,
    stat_value FLOAT NOT NULL,
    stat_type VARCHAR(20) DEFAULT 'add'
);

CREATE TABLE IF NOT EXISTS item_sockets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    socket_index INTEGER NOT NULL,
    socket_type VARCHAR(20) NOT NULL,
    is_linked BOOLEAN DEFAULT false,
    gem_id UUID REFERENCES items(id)
);

CREATE TABLE IF NOT EXISTS character_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    slot_type VARCHAR(20) NOT NULL,
    slot_index INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS character_equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    item_id UUID REFERENCES items(id) ON DELETE SET NULL,
    slot_name VARCHAR(30) NOT NULL
);

-- ============================================
-- ITEM MODIFIERS (PREFIXES & SUFFIXES)
-- ============================================

CREATE TABLE IF NOT EXISTS item_prefixes (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    tier VARCHAR(10) NOT NULL,
    ilvl_required INTEGER DEFAULT 1,
    spawn_weight INTEGER DEFAULT 100,
    faction_origin VARCHAR(100),
    lore TEXT
);

CREATE TABLE IF NOT EXISTS item_suffixes (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    tier VARCHAR(10) NOT NULL,
    ilvl_required INTEGER DEFAULT 1,
    spawn_weight INTEGER DEFAULT 100,
    faction_origin VARCHAR(100),
    lore TEXT
);

CREATE TABLE IF NOT EXISTS modifier_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    modifier_id VARCHAR(50) NOT NULL,
    modifier_type VARCHAR(20) NOT NULL,
    stat_name VARCHAR(50) NOT NULL,
    min_value FLOAT NOT NULL,
    max_value FLOAT NOT NULL,
    stat_type VARCHAR(20) DEFAULT 'add'
);

-- ============================================
-- SKILL & GEM TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS skills (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    skill_tree VARCHAR(50) NOT NULL,
    level_requirement INTEGER DEFAULT 1,
    mana_cost INTEGER DEFAULT 10,
    cooldown FLOAT DEFAULT 0,
    damage_modifier FLOAT DEFAULT 100,
    primary_attribute VARCHAR(20),
    faction_origin VARCHAR(100),
    lore TEXT
);

CREATE TABLE IF NOT EXISTS skill_upgrades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id VARCHAR(50) REFERENCES skills(id),
    upgrade_level INTEGER NOT NULL,
    bonus_description VARCHAR(200),
    bonus_stat JSONB
);

CREATE TABLE IF NOT EXISTS skill_gems (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    gem_type VARCHAR(20) NOT NULL,
    damage_type VARCHAR(20),
    level_requirement INTEGER DEFAULT 1,
    gem_color VARCHAR(20),
    base_damage FLOAT DEFAULT 0,
    cast_time FLOAT DEFAULT 0,
    mana_cost INTEGER DEFAULT 0,
    cooldown FLOAT DEFAULT 0,
    radius FLOAT DEFAULT 0,
    description TEXT,
    quality_bonuses JSONB
);

CREATE TABLE IF NOT EXISTS support_gems (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    gem_color VARCHAR(20),
    level_requirement INTEGER DEFAULT 1,
    linked_active_gems JSONB,
    bonus JSONB
);

CREATE TABLE IF NOT EXISTS character_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    skill_id VARCHAR(50) REFERENCES skills(id),
    skill_level INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS character_gems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    gem_id VARCHAR(50) REFERENCES skill_gems(id),
    gem_quality INTEGER DEFAULT 0,
    socket_index INTEGER,
    is_equipped BOOLEAN DEFAULT false
);

-- ============================================
-- CRAFTING TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS crafting_recipes (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL,
    faction_origin VARCHAR(100),
    level_requirement INTEGER DEFAULT 1,
    success_rate INTEGER DEFAULT 100,
    crafting_station VARCHAR(50),
    lore TEXT,
    requirements JSONB
);

CREATE TABLE IF NOT EXISTS recipe_inputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipe_id VARCHAR(50) REFERENCES crafting_recipes(id),
    item_id VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS recipe_outputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipe_id VARCHAR(50) REFERENCES crafting_recipes(id),
    item_id VARCHAR(100) NOT NULL,
    quantity INTEGER DEFAULT 1,
    quality VARCHAR(20),
    modifiers JSONB
);

CREATE TABLE IF NOT EXISTS currency_items (
    id VARCHAR(50) PRIMARY KEY,
    poe_original VARCHAR(50),
    name VARCHAR(100) NOT NULL,
    faction_origin VARCHAR(100),
    lore TEXT,
    description TEXT,
    currency_type VARCHAR(20),
    stack_size INTEGER DEFAULT 10,
    rarity VARCHAR(20),
    visual_description VARCHAR(200),
    source VARCHAR(200)
);

CREATE TABLE IF NOT EXISTS crafting_materials (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    tier INTEGER DEFAULT 1,
    source VARCHAR(50),
    faction_origin VARCHAR(100),
    zone VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS crafting_stations (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    faction_origin VARCHAR(100),
    station_level INTEGER DEFAULT 1,
    lore TEXT,
    available_recipes JSONB
);

CREATE TABLE IF NOT EXISTS player_crafting_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    skill_id VARCHAR(50) NOT NULL,
    skill_level INTEGER DEFAULT 1,
    experience INTEGER DEFAULT 0
);

-- ============================================
-- WORLD & ZONE TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS zones (
    id INTEGER PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    theme VARCHAR(100),
    description TEXT,
    level_min INTEGER DEFAULT 1,
    level_max INTEGER DEFAULT 10,
    elder_god_id VARCHAR(50),
    spawn_rate FLOAT DEFAULT 1.0,
    loot_quality FLOAT DEFAULT 1.0,
    experience_multiplier FLOAT DEFAULT 1.0,
    music VARCHAR(200),
    atmosphere VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS zone_items (
    id VARCHAR(50) PRIMARY KEY,
    zone_id INTEGER REFERENCES zones(id),
    item_template_id VARCHAR(100) NOT NULL,
    class_bonus JSONB,
    unique_item BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS faction_items (
    id VARCHAR(50) PRIMARY KEY,
    faction_id VARCHAR(50) NOT NULL,
    faction_name VARCHAR(100) NOT NULL,
    item_template_id VARCHAR(100) NOT NULL,
    faction_property VARCHAR(100),
    bonus_classes JSONB,
    modifiers JSONB
);

-- ============================================
-- QUEST & PROGRESSION TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS quests (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    quest_type VARCHAR(50),
    level_requirement INTEGER DEFAULT 1,
    zone_id INTEGER REFERENCES zones(id),
    experience_reward INTEGER DEFAULT 0,
    item_rewards JSONB,
    currency_rewards JSONB
);

CREATE TABLE IF NOT EXISTS character_quests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    quest_id VARCHAR(50) REFERENCES quests(id),
    status VARCHAR(20) DEFAULT 'available',
    progress JSONB,
    completed_at TIMESTAMP
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_characters_user ON characters(user_id);
CREATE INDEX idx_characters_class ON characters(character_class);
CREATE INDEX idx_items_template ON items(template_id);
CREATE INDEX idx_items_quality ON items(quality);
CREATE INDEX idx_items_level ON items(item_level);
CREATE INDEX idx_character_inventory_char ON character_inventory(character_id);
CREATE INDEX idx_character_equipment_char ON character_equipment(character_id);
CREATE INDEX idx_character_skills_char ON character_skills(character_id);
CREATE INDEX idx_skills_tree ON skills(skill_tree);
CREATE INDEX idx_zones_level ON zones(level_min, level_max);