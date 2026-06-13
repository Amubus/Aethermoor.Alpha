using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Newtonsoft.Json;

namespace FallenEmpire.Client.GameData
{
    public class DatabaseScriptGenerator
    {
        private static DatabaseScriptGenerator? _instance;
        public static DatabaseScriptGenerator Instance => _instance ??= new DatabaseScriptGenerator();

        private List<string> _insertStatements = new();

        public string GenerateAllInsertStatements()
        {
            _insertStatements.Clear();
            var sb = new StringBuilder();

            GenerateCurrencyInsertStatements();
            GenerateCraftingMaterialsStatements();
            GeneratePrefixStatements();
            GenerateSuffixStatements();
            GenerateSkillStatements();
            GenerateGemStatements();
            GenerateRecipeStatements();
            GenerateZoneStatements();
            GenerateItemTemplateStatements();

            foreach (var stmt in _insertStatements)
            {
                sb.AppendLine(stmt);
                sb.AppendLine();
            }

            return sb.ToString();
        }

        private void GenerateCurrencyInsertStatements()
        {
            var currencies = new[]
            {
                "('dust_of_cleansing', 'Orb of Scouring', 'Crafters Guild', 'A pouch of sacred dust from Roman ruins', 'Removes all modifiers', 'cleansing', 20, 'uncommon')",
                "('essence_of_ambition', 'Orb of Transmutation', 'Circle of Magi', 'Vial of magical essence', 'Upgrades to magic', 'transmutation', 30, 'common')",
                "('rune_of_enhancement', 'Orb of Augmentation', 'Elders of the Void', 'Void runestone', 'Adds modifier to magic', 'enhancement', 30, 'uncommon')",
                "('arcane_imprint', 'Orb of Enchantment', 'Circle of Magi', 'Crystal with captured patterns', 'Adds random modifier', 'enchantment', 20, 'uncommon')",
                "('seal_of_nobility', 'Orb of Registration', 'Order of the Solar', 'Royal blessed seal', 'Upgrades to rare', 'noble', 20, 'rare')",
                "('orb_of_entropy', 'Chaos Orb', 'Elders of the Void', 'Sphere of chaotic energy', 'Rerolls rare modifiers', 'entropy', 10, 'rare')",
                "('divine_spark', 'Exalted Orb', 'Celestial Realm', 'Divine spark of light', 'Adds rare modifier', 'exalted', 10, 'legendary')",
                "('blood_of_moloch', 'Vaal Orb', 'Infernal Abyss', 'Blood from Moloch', 'Corrupts item', 'corruption', 10, 'rare')",
                "('light_of_solarius', 'Blessed Orb', 'Sacred Light', 'Solarius pure light', 'Rerolls implicit', 'divine', 20, 'rare')",
                "('jewelers_tears', 'Chrome Extract', 'Crafters Guild', 'Jeweler crystal tears', 'Adds socket', 'socket', 20, 'uncommon')",
                "('chain_of_unity', 'Orb of Fusing', 'Crafters Guild', 'Golden chain links', 'Links sockets', 'linking', 20, 'uncommon')"
            };

            foreach (var c in currencies)
            {
                _insertStatements.Add($"INSERT INTO currency_items (id, name, faction_origin, lore, description, currency_type, stack_size, rarity) VALUES {c};");
            }
        }

        private void GenerateCraftingMaterialsStatements()
        {
            var materials = new[]
            {
                "('ore_iron', 'Iron Ore', 1, 'mining', 'Crafters Guild', 'Fallen Empire')",
                "('ore_silver', 'Silver Ore', 2, 'mining', 'Crafters Guild', 'Frozen Necropolis')",
                "('ore_gold', 'Gold Ore', 3, 'mining', 'Merchants Union', 'Sunken Cathedral')",
                "('ore_mithril', 'Mithril Ore', 4, 'mining', 'Crafters Guild', 'Deep Undercity')",
                "('wood_plank', 'Wooden Plank', 1, 'woodcutting', 'Crafters Guild', 'Fallen Empire')",
                "('wood_oak', 'Oak Wood', 2, 'woodcutting', 'Druids of the Grove', 'Blighted Wilds')",
                "('leather_common', 'Common Leather', 1, 'skinning', 'Crafters Guild', 'Fallen Empire')",
                "('cloth_linen', 'Linen Cloth', 1, 'tailoring', 'Crafters Guild', 'Fallen Empire')",
                "('crystal_quartz', 'Quartz Crystal', 2, 'mining', 'Crafters Guild', 'Deep Undercity')",
                "('bone_common', 'Common Bone', 1, 'monster_drop', 'Elders of the Void', 'Fallen Empire')",
                "('essence_fire', 'Moloch Ember', 4, 'essences', 'Infernal Abyss', 'Infernal Abyss')",
                "('essence_cold', 'Ymir Chill', 4, 'essences', 'Frozen Necropolis', 'Frozen Necropolis')",
                "('fossil_primordial', 'Cosmic Shard', 4, 'delve', 'Deep Undercity', 'Deep Undercity')"
            };

            foreach (var m in materials)
            {
                _insertStatements.Add($"INSERT INTO crafting_materials (id, name, tier, source, faction_origin, zone) VALUES {m};");
            }
        }

        private void GeneratePrefixStatements()
        {
            var prefixes = new[]
            {
                "('shaper', 'Shaper''s', 't1', 1, 100, 'Crafters Guild', 'Ancient crafting mastery')",
                "('savage', 'Savage', 't2', 5, 150, 'Brotherhood of Blood', 'Brutal warrior power')",
                "('fiery', 'Fiery', 't3', 8, 120, 'Infernal Abyss', 'Moloch fire blessing')",
                "('freezing', 'Freezing', 't3', 10, 120, 'Frozen Necropolis', 'Ymir frost touch')",
                "('storm', 'Storm', 't4', 15, 100, 'Frozen Necropolis', 'Thor lightning channel')",
                "('poison', 'Venomous', 't4', 12, 110, 'Blighted Wilds', 'Verda corruption')",
                "('bloody', 'Bloody', 't5', 18, 130, 'Brotherhood of Blood', 'Blood rage effect')",
                "('ethereal', 'Ethereal', 't5', 20, 80, 'Elders of the Void', 'Void energy weave')",
                "('sacred', 'Sacred', 't6', 25, 90, 'Order of the Solar', 'Holy blessing')",
                "('void', 'Void', 't7', 30, 60, 'Elders of the Void', 'Nyarlathotep chaos')",
                "('dragon', 'Dragon', 't8', 40, 50, 'Iron Fortress', 'Ferrum forge power')",
                "('titan', 'Titan', 't9', 50, 40, 'Ancient Empire', 'Colossal strength')",
                "('primordial', 'Primordial', 't10', 65, 25, 'Elders of the Void', 'First age power')",
                "('elder', 'Elder', 't11', 80, 15, 'Elders of the Void', 'Cosmic elder wisdom')",
                "('cosmic', 'Cosmic', 't12', 90, 10, 'Void Nexus', 'Outer god power')"
            };

            foreach (var p in prefixes)
            {
                _insertStatements.Add($"INSERT INTO item_prefixes (id, name, tier, ilvl_required, spawn_weight, faction_origin, lore) VALUES {p};");
            }
        }

        private void GenerateSuffixStatements()
        {
            var suffixes = new[]
            {
                "('of_iron', 'of Iron', 't1', 1, 150, 'Crafters Guild', 'Standard iron quality')",
                "('of_steel', 'of Steel', 't2', 5, 140, 'Crafters Guild', 'Enhanced steel forging')",
                "('of_wisdom', 'of Wisdom', 't2', 5, 130, 'Circle of Magi', 'Arcane knowledge')",
                "('of_agility', 'of Agility', 't3', 8, 130, 'Covenant of Shadows', 'Swift movement')",
                "('of_vitality', 'of Vitality', 't4', 15, 110, 'Crafters Guild', 'Life force enhancement')",
                "('of_power', 'of Power', 't5', 20, 85, 'Brotherhood of Blood', 'Raw strength')",
                "('of_tenacity', 'of Tenacity', 't5', 18, 90, 'Guardian Order', 'Enduring resilience')",
                "('of_sorcery', 'of Sorcery', 't3', 10, 120, 'Circle of Magi', 'Spell mastery')",
                "('of_arcana', 'of Arcana', 't7', 35, 70, 'Circle of Magi', 'Arcane supremacy')",
                "('of_ascension', 'of Ascension', 't8', 50, 50, 'Celestial Realm', 'Transcendent power')",
                "('of_immortality', 'of Immortality', 't9', 65, 35, 'Eternal Shadow', 'Unending life')",
                "('of_divinity', 'of Divinity', 't10', 80, 25, 'Sacred Light', 'Divine blessing')",
                "('of_eternity', 'of Eternity', 't11', 95, 15, 'Eternal Shadow', 'Timeless essence')"
            };

            foreach (var s in suffixes)
            {
                _insertStatements.Add($"INSERT INTO item_suffixes (id, name, tier, ilvl_required, spawn_weight, faction_origin, lore) VALUES {s};");
            }
        }

        private void GenerateSkillStatements()
        {
            var skills = new[]
            {
                "('power_strike', 'Power Strike', 'A powerful melee strike', 'Primary', 'strength_tree', 1, 10, 3, 150, 'strength', 'Brotherhood of Blood', 'Basic barbarian attack')",
                "('double_strike', 'Double Strike', 'Strike twice rapidly', 'Primary', 'dexterity_tree', 1, 8, 2, 100, 'dexterity', 'Covenant of Shadows', 'Assassin combo attack')",
                "('arcane_bolt', 'Arcane Bolt', 'Bolt of pure magic', 'Primary', 'intelligence_tree', 1, 12, 0.5, 120, 'intelligence', 'Circle of Magi', 'Basic wizard spell')",
                "('raise_skeleton', 'Raise Skeleton', 'Summon skeletal warriors', 'Primary', 'necromancer_tree', 1, 30, 10, 0, 'intelligence', 'Elders of the Void', 'Basic necromancy')",
                "('fireball', 'Fireball', 'Explosive fire projectile', 'Primary', 'intelligence_tree', 3, 15, 0.8, 130, 'intelligence', 'Circle of Magi', 'Pyromancer classic')",
                "('frost_nova', 'Frost Nova', 'Freezing area burst', 'Secondary', 'intelligence_tree', 4, 15, 4, 100, 'intelligence', 'Circle of Magi', 'Cryomancer control')",
                "('whirlwind', 'Whirlwind', 'Spinning damage attack', 'Secondary', 'strength_tree', 10, 20, 8, 60, 'strength', 'Brotherhood of Blood', 'Barbarian area attack')",
                "('rain_of_arrows', 'Rain of Arrows', 'Arrow volley', 'Secondary', 'dexterity_tree', 8, 25, 10, 50, 'dexterity', 'Druids of the Grove', 'Ranger area attack')",
                "('shield_wall', 'Shield Wall', 'Defensive stance', 'Utility', 'strength_tree', 8, 20, 12, 0, 'strength', 'Order of the Solar', 'Paladin defense')",
                "('war_cry', 'War Cry', 'Boost allies, fear enemies', 'Utility', 'strength_tree', 5, 25, 15, 0, 'strength', 'Brotherhood of Blood', 'Barbarian buff')",
                "('phase_acrobatic', 'Phase Acrobatics', 'Roll through enemies', 'Utility', 'dexterity_tree', 4, 15, 12, 0, 'dexterity', 'Covenant of Shadows', 'Rogue mobility')",
                "('corpse_explosion', 'Corpse Explosion', 'Explode nearby corpses', 'Secondary', 'necromancer_tree', 8, 25, 6, 150, 'intelligence', 'Elders of the Void', 'Necromancer AOE')",
                "('soul_drain', 'Soul Drain', 'Drain life force', 'Primary', 'necromancer_tree', 5, 20, 4, 80, 'intelligence', 'Elders of the Void', 'Vampiric touch')",
                "('meteor', 'Meteor', 'Summon meteor impact', 'Secondary', 'intelligence_tree', 22, 60, 15, 200, 'intelligence', 'Infernal Abyss', 'Pyromancer ultimate')",
                "('army_of_the_dead', 'Army of the Dead', 'Raise undead army', 'Ultimate', 'necromancer_tree', 32, 200, 180, 0, 'intelligence', 'Elders of the Void', 'Necromancer army')"
            };

            foreach (var s in skills)
            {
                _insertStatements.Add($"INSERT INTO skills (id, name, description, category, skill_tree, level_requirement, mana_cost, cooldown, damage_modifier, primary_attribute, faction_origin, lore) VALUES ({s});");
            }
        }

        private void GenerateGemStatements()
        {
            var gems = new[]
            {
                "('gem_fireball', 'Fireball', 'Active', 'Fire', 1, 'red', 15, 0.5, 8, 0.5, 8, 'Hurl a ball of fire')",
                "('gem_frost_nova', 'Frost Nova', 'Active', 'Cold', 4, 'blue', 12, 0.3, 15, 4, 20, 'Freezing area burst')",
                "('gem_lightning_strike', 'Lightning Strike', 'Active', 'Lightning', 6, 'blue', 18, 0.4, 12, 0.8, 25, 'Bolt of lightning')",
                "('gem_poison_arrow', 'Poison Arrow', 'Active', 'Poison', 8, 'green', 8, 0.6, 10, 0.6, 12, 'Poisoned arrow')",
                "('gem_bleed_edge', 'Bleed Edge', 'Active', 'Bleed', 3, 'red', 10, 0, 5, 0, 8, 'Bleeding wound')",
                "('gem_holy_smite', 'Holy Smite', 'Active', 'Holy', 5, 'white', 20, 0.5, 15, 1.5, 25, 'Holy damage')",
                "('gem_chaos_bolt', 'Chaos Bolt', 'Active', 'Chaos', 20, 'purple', 25, 0.6, 20, 1.2, 30, 'Chaos damage')",
                "('gem_vampiric_touch', 'Vampiric Touch', 'Active', 'Chaos', 12, 'purple', 16, 0.8, 18, 3, 20, 'Life drain')",
                "('gem_summon_skeleton', 'Summon Skeleton', 'Active', 'Summon', 4, 'green', 0, 1.0, 25, 10, 0, 'Summon skeleton')",
                "('gem_summon_golem', 'Summon Golem', 'Active', 'Summon', 18, 'red', 0, 2.0, 60, 30, 0, 'Summon golem')"
            };

            foreach (var g in gems)
            {
                _insertStatements.Add($"INSERT INTO skill_gems (id, name, gem_type, damage_type, level_requirement, gem_color, base_damage, cast_time, mana_cost, cooldown, radius, description) VALUES ({g});");
            }
        }

        private void GenerateRecipeStatements()
        {
            var recipes = new[]
            {
                "('recipe_iron_weapon', 'Iron Weapon Forging', 'Basic', 'Crafters Guild', 1, 100, 'anvil', 'Basic weapon creation')",
                "('recipe_transmute_item', 'Essence of Ambition', 'Transmutation', 'Circle of Magi', 1, 100, 'transmutation_circle', 'Create magic item')",
                "('recipe_regal_upgrade', 'Seal of Nobility', 'Noble Upgrade', 'Order of the Solar', 20, 100, 'holy_altar', 'Create rare item')",
                "('recipe_chaos_reroll', 'Orb of Entropy', 'Entropy', 'Elders of the Void', 30, 100, 'void_gateway', 'Reroll rare item')",
                "('recipe_add_socket', 'Jeweler''s Tears', 'Socket', 'Crafters Guild', 15, 50, 'jeweler_bench', 'Add socket to item')",
                "('recipe_corrupt', 'Blood of Moloch', 'Corruption', 'Infernal Abyss', 40, 20, 'corruption_altar', 'Corrupt item')"
            };

            foreach (var r in recipes)
            {
                _insertStatements.Add($"INSERT INTO crafting_recipes (id, name, type, faction_origin, level_requirement, success_rate, crafting_station, lore) VALUES ({r});");
            }
        }

        private void GenerateZoneStatements()
        {
            var zones = new[]
            {
                "(1, 'Fallen Empire', 'Roman/Greek', 'Ruins of ancient Rome', 1, 15, 'valerius', 1.0, 1.0, 1.0, 'roman_ruins.ogg', 'dark')",
                "(2, 'Frozen Necropolis', 'Nordic Ice', 'Viking ice tombs', 15, 25, 'ymir', 1.0, 1.0, 1.1, 'nordic_ice.ogg', 'cold')",
                "(3, 'Sunken Cathedral', 'Gothic Catholic', 'Flooded gothic cathedrals', 25, 35, 'malachai', 1.1, 1.1, 1.2, 'gothic_cathedral.ogg', 'horror')",
                "(4, 'Deep Undercity', 'Lost Civilization', 'Alien geometry ruins', 35, 45, 'azathul', 1.2, 1.2, 1.3, 'lost_civ.ogg', 'cosmic')",
                "(5, 'Blighted Wilds', 'Corrupted Nature', 'Twisted by corruption', 45, 55, 'verda', 1.2, 1.2, 1.3, 'blighted_nature.ogg', 'organic')",
                "(6, 'Iron Fortress', 'Industrial/Mechanical', 'Steam-powered fortress', 55, 65, 'ferrum', 1.3, 1.3, 1.4, 'industrial.ogg', 'mechanical')",
                "(7, 'Infernal Abyss', 'Demonic', 'Hell dimensions', 65, 75, 'moloch', 1.4, 1.4, 1.5, 'infernal.ogg', 'fiery')",
                "(8, 'Celestial Realm', 'Angelic', 'Corrupted heaven', 75, 85, 'seraphiel', 1.5, 1.5, 1.6, 'celestial.ogg', 'radiant')"
            };

            foreach (var z in zones)
            {
                _insertStatements.Add($"INSERT INTO zones (id, name, theme, description, level_min, level_max, elder_god_id, spawn_rate, loot_quality, experience_multiplier, music, atmosphere) VALUES {z};");
            }
        }

        private void GenerateItemTemplateStatements()
        {
            _insertStatements.Add("-- Item templates are loaded from JSON files");
            _insertStatements.Add("-- See Data/Items/item_templates.json and items_with_prefixes.json");
        }

        public void SaveToFile(string filePath)
        {
            string sql = GenerateAllInsertStatements();
            File.WriteAllText(filePath, sql);
        }

        public string GetTableCreationScript()
        {
            return @"-- ============================================
-- COMPLETE DATABASE SCHEMA FOR FALLEN EMPIRE
-- ============================================

-- Users Table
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

-- Characters Table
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

-- Items Table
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

-- Item Stats Table
CREATE TABLE IF NOT EXISTS item_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    stat_name VARCHAR(50) NOT NULL,
    stat_value FLOAT NOT NULL,
    stat_type VARCHAR(20) DEFAULT 'add'
);

-- Item Sockets Table
CREATE TABLE IF NOT EXISTS item_sockets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    socket_index INTEGER NOT NULL,
    socket_type VARCHAR(20) NOT NULL,
    is_linked BOOLEAN DEFAULT false,
    gem_id UUID REFERENCES items(id)
);

-- Character Inventory Table
CREATE TABLE IF NOT EXISTS character_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    slot_type VARCHAR(20) NOT NULL,
    slot_index INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1
);

-- Character Equipment Table
CREATE TABLE IF NOT EXISTS character_equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    item_id UUID REFERENCES items(id) ON DELETE SET NULL,
    slot_name VARCHAR(30) NOT NULL
);

-- Item Prefixes Table
CREATE TABLE IF NOT EXISTS item_prefixes (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    tier VARCHAR(10) NOT NULL,
    ilvl_required INTEGER DEFAULT 1,
    spawn_weight INTEGER DEFAULT 100,
    faction_origin VARCHAR(100),
    lore TEXT
);

-- Item Suffixes Table
CREATE TABLE IF NOT EXISTS item_suffixes (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    tier VARCHAR(10) NOT NULL,
    ilvl_required INTEGER DEFAULT 1,
    spawn_weight INTEGER DEFAULT 100,
    faction_origin VARCHAR(100),
    lore TEXT
);

-- Modifier Stats Table
CREATE TABLE IF NOT EXISTS modifier_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    modifier_id VARCHAR(50) NOT NULL,
    modifier_type VARCHAR(20) NOT NULL,
    stat_name VARCHAR(50) NOT NULL,
    min_value FLOAT NOT NULL,
    max_value FLOAT NOT NULL,
    stat_type VARCHAR(20) DEFAULT 'add'
);

-- Skills Table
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

-- Skill Upgrades Table
CREATE TABLE IF NOT EXISTS skill_upgrades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id VARCHAR(50) REFERENCES skills(id),
    upgrade_level INTEGER NOT NULL,
    bonus_description VARCHAR(200),
    bonus_stat JSONB
);

-- Skill Gems Table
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

-- Support Gems Table
CREATE TABLE IF NOT EXISTS support_gems (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    gem_color VARCHAR(20),
    level_requirement INTEGER DEFAULT 1,
    linked_active_gems JSONB,
    bonus JSONB
);

-- Character Skills Table
CREATE TABLE IF NOT EXISTS character_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    skill_id VARCHAR(50) REFERENCES skills(id),
    skill_level INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true
);

-- Character Gems Table
CREATE TABLE IF NOT EXISTS character_gems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    gem_id VARCHAR(50) REFERENCES skill_gems(id),
    gem_quality INTEGER DEFAULT 0,
    socket_index INTEGER,
    is_equipped BOOLEAN DEFAULT false
);

-- Crafting Recipes Table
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

-- Recipe Inputs Table
CREATE TABLE IF NOT EXISTS recipe_inputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipe_id VARCHAR(50) REFERENCES crafting_recipes(id),
    item_id VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL
);

-- Recipe Outputs Table
CREATE TABLE IF NOT EXISTS recipe_outputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipe_id VARCHAR(50) REFERENCES crafting_recipes(id),
    item_id VARCHAR(100) NOT NULL,
    quantity INTEGER DEFAULT 1,
    quality VARCHAR(20),
    modifiers JSONB
);

-- Currency Items Table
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

-- Crafting Materials Table
CREATE TABLE IF NOT EXISTS crafting_materials (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    tier INTEGER DEFAULT 1,
    source VARCHAR(50),
    faction_origin VARCHAR(100),
    zone VARCHAR(100)
);

-- Crafting Stations Table
CREATE TABLE IF NOT EXISTS crafting_stations (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    faction_origin VARCHAR(100),
    station_level INTEGER DEFAULT 1,
    lore TEXT,
    available_recipes JSONB
);

-- Player Crafting Skills Table
CREATE TABLE IF NOT EXISTS player_crafting_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    skill_id VARCHAR(50) NOT NULL,
    skill_level INTEGER DEFAULT 1,
    experience INTEGER DEFAULT 0
);

-- Zones Table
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

-- Zone Items Table
CREATE TABLE IF NOT EXISTS zone_items (
    id VARCHAR(50) PRIMARY KEY,
    zone_id INTEGER REFERENCES zones(id),
    item_template_id VARCHAR(100) NOT NULL,
    class_bonus JSONB,
    unique_item BOOLEAN DEFAULT false
);

-- Faction Items Table
CREATE TABLE IF NOT EXISTS faction_items (
    id VARCHAR(50) PRIMARY KEY,
    faction_id VARCHAR(50) NOT NULL,
    faction_name VARCHAR(100) NOT NULL,
    item_template_id VARCHAR(100) NOT NULL,
    faction_property VARCHAR(100),
    bonus_classes JSONB,
    modifiers JSONB
);

-- Quests Table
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

-- Character Quests Table
CREATE TABLE IF NOT EXISTS character_quests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    quest_id VARCHAR(50) REFERENCES quests(id),
    status VARCHAR(20) DEFAULT 'available',
    progress JSONB,
    completed_at TIMESTAMP
);

-- Indexes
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
";
        }
    }
}