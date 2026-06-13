using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.GameData;
using CoreGame = FallenEmpire.Client.Core.Game;
using GameState = FallenEmpire.Client.Core.GameState;

namespace FallenEmpire.Client.UI.Screens
{
    public class SubclassSelectionScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(150, 50);
        private Vector2 _size = new(700, 580);
        private int _selectedIndex;
        private List<SubClassInfo> _subclasses = new();
        private CharacterData? _character;
        
        public string Name => "SubclassSelection";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 102;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() 
        {
            LoadSubclasses();
        }
        public void OnHide() { }

        private void LoadSubclasses()
        {
            _subclasses.Clear();
            var coreGame = CoreGame.Instance;
            if (coreGame?.CharacterManager.CurrentCharacter == null) return;
            
            _character = coreGame.CharacterManager.CurrentCharacter;
            var className = _character.CharacterClass;
            
            _subclasses = className.ToLower() switch
            {
                "barbarian" => new() {
                    new() { id = "berserker", name = "Berserker", description = "Rage-filled warrior sacrificing defense for maximum offense.", unlocked = _character.Level >= 30, trial = "Trial of Fury", statBonus = "+15% Physical Dmg, +5% Crit, +5 STR" },
                    new() { id = "titan", name = "Titan", description = "Colossal juggernaut who crushes all opposition.", unlocked = _character.Level >= 30, trial = "Trial of Stone", statBonus = "+50 Armor, +5 STR, +5 VIT" }
                },
                "paladin" => new() {
                    new() { id = "templar", name = "Templar", description = "Devoted protector with healing abilities.", unlocked = _character.Level >= 30, trial = "Trial of Light", statBonus = "+20% Healing, +30 HP, +4 VIT, +4 WIS" },
                    new() { id = "inquisitor", name = "Inquisitor", description = "Righteous hunter of darkness.", unlocked = _character.Level >= 30, trial = "Trial of Justice", statBonus = "+20% Holy Dmg, +3% Crit, +5 WIS, +3 STR" }
                },
                "necromancer" => new() {
                    new() { id = "deathknight", name = "Death Knight", description = "Undead warrior combining melee with dark magic.", unlocked = _character.Level >= 30, trial = "Trial of Undeath", statBonus = "+20% Minion Dmg, +10% Phys Dmg, +4 STR, +3 INT" },
                    new() { id = "spiritmaster", name = "Spirit Master", description = "Wielder of devastating area soul magic.", unlocked = _character.Level >= 30, trial = "Trial of Souls", statBonus = "+25% Area Dmg, +30 Mana, +5 INT, +3 WIS" }
                },
                "wizard" => new() {
                    new() { id = "pyromancer", name = "Pyromancer", description = "Master of devastating fire magic.", unlocked = _character.Level >= 30, trial = "Trial of Flames", statBonus = "+25% Fire Dmg, +5% Crit, +5 INT" },
                    new() { id = "cryomancer", name = "Cryomancer", description = "Master of ice with crowd control.", unlocked = _character.Level >= 30, trial = "Trial of Frost", statBonus = "+20% Cold Dmg, +15% Freeze, +30 Mana, +4 INT, +3 WIS" }
                },
                "rogue" => new() {
                    new() { id = "assassin", name = "Assassin", description = "Deadly killer with critical strikes.", unlocked = _character.Level >= 30, trial = "Trial of Shadows", statBonus = "+8% Crit, +20% Crit Dmg, +10% Evasion, +5 DEX" },
                    new() { id = "trickster", name = "Trickster", description = "Master of deception.", unlocked = _character.Level >= 30, trial = "Trial of Illusion", statBonus = "+15% Dodge, +15% Evasion, +10% CDR, +4 DEX, +3 WIS" }
                },
                "ranger" => new() {
                    new() { id = "pathfinder", name = "Pathfinder", description = "Wilderness expert with pet synergy.", unlocked = _character.Level >= 30, trial = "Trial of Wild", statBonus = "+25% Pet Dmg, +20% Pet HP, +10% Ranged, +4 DEX, +3 WIS" },
                    new() { id = "sniper", name = "Sniper", description = "Precision marksman.", unlocked = _character.Level >= 30, trial = "Trial of Precision", statBonus = "+20% Ranged Dmg, +5% Crit, +25% Range, +5 DEX" }
                },
                "monk" => new() {
                    new() { id = "shadow_monk", name = "Shadow Monk", description = "Chi-fueled deadly techniques.", unlocked = _character.Level >= 30, trial = "Trial of Shadow", statBonus = "+6% Crit, +12% Atk Spd, +25 Chi, +5 DEX" },
                    new() { id = "master_monk", name = "Master Monk", description = "Enlightened with area chi.", unlocked = _character.Level >= 30, trial = "Trial of Enlightenment", statBonus = "+20% Area Dmg, +20% Stun, +30 Chi, +5 WIS" }
                },
                "bard" => new() {
                    new() { id = "war_poet", name = "War Poet", description = "Bard who empowers warriors.", unlocked = _character.Level >= 30, trial = "Trial of Song", statBonus = "+25% Buff Dur, +15% Ally Dmg, +20 Mana, +5 WIS" },
                    new() { id = "enchanter", name = "Enchanter", description = "Debuff and charm abilities.", unlocked = _character.Level >= 30, trial = "Trial of Charms", statBonus = "+30% Charm, +20% Debuff, +25 Mana, +4 INT, +3 WIS" }
                },
                "druid" => new() {
                    new() { id = "moonkin", name = "Moonkin", description = "Celestial stellar magic.", unlocked = _character.Level >= 30, trial = "Trial of Stars", statBonus = "+20% Nature Dmg, +15% Spell, +25 Mana, +5 WIS" },
                    new() { id = "wildhunter", name = "Wild Hunter", description = "Feral beast form.", unlocked = _character.Level >= 30, trial = "Trial of Beasts", statBonus = "+25% Beast Dmg, +20% HP, +10% LifeSteal, +3 DEX, +4 VIT" }
                },
                "shaman" => new() {
                    new() { id = "totem_shaman", name = "Totem Shaman", description = "Master of elemental totems.", unlocked = _character.Level >= 30, trial = "Trial of Totems", statBonus = "+30% Totem Dur, +20% Aura, +20 Mana, +5 WIS" },
                    new() { id = "blood_shaman", name = "Blood Shaman", description = "Sacrificial for power.", unlocked = _character.Level >= 30, trial = "Trial of Blood", statBonus = "+25% Blood Dmg, +20% Sacrifice, +15% LifeSteal, +5 VIT" }
                },
                "berserker" => new() {
                    new() { id = "marauder", name = "Marauder", description = "Savage leaving destruction.", unlocked = _character.Level >= 30, trial = "Trial of Carnage", statBonus = "+10% Dmg Refl, +15% LifeSteal, +20% Rage, +5 STR" },
                    new() { id = "ravager", name = "Ravager", description = "Bleed-focused combat.", unlocked = _character.Level >= 30, trial = "Trial of Bloodshed", statBonus = "+25% Bleed Dmg, +10% Atk Spd, +15% HP, +4 STR, +3 DEX" }
                },
                "templar" => new() {
                    new() { id = "guardian", name = "Guardian", description = "Stout protector.", unlocked = _character.Level >= 30, trial = "Trial of Shield", statBonus = "+30% Taunt, +15% DR, +20% Block, +5 VIT" },
                    new() { id = "crusader", name = "Crusader", description = "Holy warrior offense/defense.", unlocked = _character.Level >= 30, trial = "Trial of Faith", statBonus = "+15% Holy Dmg, +20% Heal, +20% HP, +4 VIT, +3 STR" }
                },
                "warlock" => new() {
                    new() { id = "demonologist", name = "Demonologist", description = "Demonic summon master.", unlocked = _character.Level >= 30, trial = "Trial of Demons", statBonus = "+25% Demon Dmg, +25% Demon HP, +30% Infernal, +5 INT" },
                    new() { id = "afflictor", name = "Afflictor", description = "Curse specialist.", unlocked = _character.Level >= 30, trial = "Trial of Curses", statBonus = "+30% Curse Dmg, +25% Affliction, +25 Mana, +4 INT, +3 WIS" }
                },
                "guardian" => new() {
                    new() { id = "sentinel", name = "Sentinel", description = "Indestructible shield wall.", unlocked = _character.Level >= 30, trial = "Trial of Eternity", statBonus = "+20% DR, +40 Armor, +30% HP, +5 VIT" },
                    new() { id = "warden", name = "Warden", description = "Area protector.", unlocked = _character.Level >= 30, trial = "Trial of Wards", statBonus = "+35% Ward, +25% Shield, +25 Armor, +4 VIT, +3 WIS" }
                },
                _ => new()
            };
            
            _selectedIndex = 0;
        }

        public void HandleInput()
        {
            var coreGame = CoreGame.Instance;
            if (coreGame == null || _character == null) return;

            var keyboard = Keyboard.GetState();

            if (keyboard[Keys.Up] == KeyState.Down)
            {
                _selectedIndex = (_selectedIndex - 1 + _subclasses.Count) % _subclasses.Count;
            }
            if (keyboard[Keys.Down] == KeyState.Down)
            {
                _selectedIndex = (_selectedIndex + 1) % _subclasses.Count;
            }
            if (keyboard[Keys.Enter] == KeyState.Down)
            {
                var selected = _subclasses[_selectedIndex];
                if (selected.unlocked || _character.Level >= 30)
                {
                    coreGame.CharacterManager.SelectSubClass(_character.Id, selected.id);
                    coreGame.ShowSubclassSelected();
                }
            }
            if (keyboard[Keys.Escape] == KeyState.Down)
            {
                coreGame.CloseSubclassSelection();
            }
        }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var coreGame = CoreGame.Instance;
            var sm = coreGame?.ScreenManager;
            var sb = coreGame?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(15, 15, 25, 245));
            
            var titleX = _position.X + _size.X / 2;
            sb.DrawString(sm.TitleFont, "Choose Your Subclass", new Vector2(titleX - 100, _position.Y + 15), Color.Gold);
            
            var className = _character?.CharacterClass ?? "";
            sb.DrawString(sm.HeaderFont, $"Selected Class: {className} (Lv.{_character?.Level ?? 1})", new Vector2(_position.X + 30, _position.Y + 50), Color.Cyan);

            int subX = (int)_position.X + 30;
            int subY = (int)_position.Y + 85;
            
            for (int i = 0; i < _subclasses.Count; i++)
            {
                var sub = _subclasses[i];
                var isSelected = i == _selectedIndex;
                
                var bgColor = isSelected ? new Color(80, 70, 50, 220) : new Color(35, 35, 45, 180);
                var borderColor = isSelected ? Color.Gold : (sub.unlocked ? Color.Green : Color.Gray);
                
                sb.Draw(sm.PixelTexture, new Rectangle(subX, subY, (int)_size.X - 60, 100), bgColor);
                sb.Draw(sm.PixelTexture, new Rectangle(subX, subY, (int)_size.X - 60, 3), borderColor);
                sb.Draw(sm.PixelTexture, new Rectangle(subX, subY + 97, (int)_size.X - 60, 3), borderColor);
                sb.Draw(sm.PixelTexture, new Rectangle(subX, subY, 3, 100), borderColor);
                sb.Draw(sm.PixelTexture, new Rectangle(subX + (int)_size.X - 63, subY, 3, 100), borderColor);
                
                var nameColor = isSelected ? Color.Yellow : (sub.unlocked ? Color.White : Color.Gray);
                sb.DrawString(sm.HeaderFont, sub.name, new Vector2(subX + 15, subY + 10), nameColor);
                
                var subClassName = sub.unlocked ? "Unlocked!" : $"Locked (Complete: {sub.trial})";
                var statusColor = sub.unlocked ? Color.Green : Color.Red;
                sb.DrawString(sm.BodyFont, $"[{subClassName}]", new Vector2(subX + 15, subY + 35), statusColor);
                
                sb.DrawString(sm.BodyFont, sub.description, new Vector2(subX + 15, subY + 55), Color.LightGray);
                
                sb.DrawString(sm.BodyFont, sub.statBonus, new Vector2(subX + 15, subY + 78), Color.Gold);
                
                subY += 115;
            }

            int footerY = (int)_position.Y + (int)_size.Y - 40;
            sb.DrawString(sm.BodyFont, "[Arrow Keys] Select  [Enter] Confirm  [Escape] Later", new Vector2(_position.X + 30, footerY), Color.Gray);
        }
        
        private class SubClassInfo
        {
            public string id = "";
            public string name = "";
            public string description = "";
            public bool unlocked = false;
            public string trial = "";
            public string statBonus = "";
        }
    }
}