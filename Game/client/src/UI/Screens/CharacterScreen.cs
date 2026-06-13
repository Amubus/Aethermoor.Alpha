using System;
using System.Linq;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI.Screens
{
    public class CharacterScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(150, 60);
        private Vector2 _size = new(500, 480);
        private SpriteFont? _titleFont;
        private SpriteFont? _headerFont;
        private SpriteFont? _bodyFont;
        private int _selectedTab;

        public string Name => "Character";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 12;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _headerFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Header");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Microsoft.Xna.Framework.Input.Keyboard.GetState();
            
            if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Tab))
            {
                _selectedTab = (_selectedTab + 1) % 3;
            }
        }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 240));

            sb.DrawStringSafe(_titleFont, "Character", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var tabs = new[] { "Stats", "Equipment", "Skills" };
            var tabX = (int)_position.X + 20;
            var tabY = (int)_position.Y + 45;
            
            for (int i = 0; i < tabs.Length; i++)
            {
                var color = i == _selectedTab ? Color.Yellow : Color.Gray;
                sb.DrawStringSafe(_headerFont, tabs[i], new Vector2(tabX, tabY), color);
                tabX += 100;
            }

            switch (_selectedTab)
            {
                case 0: DrawStatsTab(sb, sm); break;
                case 1: DrawEquipmentTab(sb, sm); break;
                case 2: DrawSkillsTab(sb, sm); break;
            }
        }

        private void DrawStatsTab(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var statsY = _position.Y + 80;

            sb.DrawStringSafe(_headerFont, "Attributes", new Vector2(_position.X + 20, statsY), Color.White);
            statsY += 25;

            DrawStatRow(sb, $"Strength: {player.Stats.Strength}", _position.X + 20, statsY, Color.Red);
            statsY += 20;
            DrawStatRow(sb, $"Dexterity: {player.Stats.Dexterity}", _position.X + 20, statsY, Color.Green);
            statsY += 20;
            DrawStatRow(sb, $"Intelligence: {player.Stats.Intelligence}", _position.X + 20, statsY, Color.Blue);
            statsY += 20;
            DrawStatRow(sb, $"Vitality: {player.Stats.Vitality}", _position.X + 20, statsY, Color.Pink);
            statsY += 20;
            DrawStatRow(sb, $"Wisdom: {player.Stats.Wisdom}", _position.X + 20, statsY, Color.Purple);
            statsY += 30;

            sb.DrawStringSafe(_headerFont, "Combat", new Vector2(_position.X + 20, statsY), Color.White);
            statsY += 25;

            DrawStatRow(sb, $"Health: {player.Health:F0}/{player.MaxHealth}", _position.X + 20, statsY, Color.Red);
            statsY += 20;
            DrawStatRow(sb, $"Mana: {player.Mana:F0}/{player.MaxMana}", _position.X + 20, statsY, Color.Blue);
            statsY += 20;
            DrawStatRow(sb, $"Armor: {player.Stats.Armor}", _position.X + 20, statsY, Color.Gray);
            statsY += 20;
            DrawStatRow(sb, $"Critical: {player.Stats.CriticalChance}%", _position.X + 20, statsY, Color.Yellow);
            statsY += 20;
            DrawStatRow(sb, $"Attack Speed: {player.Stats.AttackSpeed:F2}x", _position.X + 20, statsY, Color.Orange);
            statsY += 30;

            sb.DrawStringSafe(_headerFont, "Resistances", new Vector2(_position.X + 20, statsY), Color.White);
            statsY += 25;

            DrawStatRow(sb, $"Fire: {player.Stats.FireResistance}%", _position.X + 20, statsY, Color.OrangeRed);
            statsY += 20;
            DrawStatRow(sb, $"Cold: {player.Stats.ColdResistance}%", _position.X + 20, statsY, Color.LightBlue);
            statsY += 20;
            DrawStatRow(sb, $"Lightning: {player.Stats.LightningResistance}%", _position.X + 20, statsY, Color.Yellow);
            statsY += 20;
            DrawStatRow(sb, $"Chaos: {player.Stats.ChaosResistance}%", _position.X + 20, statsY, Color.Violet);
        }

        private void DrawEquipmentTab(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var equipY = _position.Y + 80;
            var equipX = _position.X + 20;

            var slots = new[]
            {
                ("Weapon", player.Equipment.Weapon),
                ("Armor", player.Equipment.Armor),
                ("Helmet", player.Equipment.Helmet),
                ("Gloves", player.Equipment.Gloves),
                ("Boots", player.Equipment.Boots),
                ("Shield", player.Equipment.Shield),
                ("Ring 1", player.Equipment.Ring1),
                ("Ring 2", player.Equipment.Ring2),
                ("Amulet", player.Equipment.Amulet),
                ("Belt", player.Equipment.Belt)
            };

            foreach (var (slotName, item) in slots)
            {
                var color = item != null ? Color.White : Color.DarkGray;
                var itemName = item?.Name ?? "(Empty)";
                sb.DrawStringSafe(_bodyFont, $"{slotName}:", new Vector2(equipX, equipY), Color.Gray);
                sb.DrawStringSafe(_bodyFont, itemName, new Vector2(equipX + 80, equipY), color);
                equipY += 22;

                if (item != null)
                {
                    if (item.Prefix != null)
                        sb.DrawStringSafe(_bodyFont, $"  {item.Prefix.Name}", new Vector2(equipX + 80, equipY), Color.Magenta);
                    equipY += 18;
                }
                equipY += 5;
            }
        }

        private void DrawSkillsTab(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var skillsY = _position.Y + 80;

            sb.DrawStringSafe(_headerFont, "Active Skills", new Vector2(_position.X + 20, skillsY), Color.White);
            skillsY += 25;

            var activeSkills = GameData.SkillManager.Instance.GetSkillsForClass(player.CharacterClass).Take(5);
            foreach (var skill in activeSkills)
            {
                sb.DrawStringSafe(_bodyFont, $"• {skill.Name}", new Vector2(_position.X + 20, skillsY), Color.Yellow);
                skillsY += 20;
            }

            skillsY += 20;
            sb.DrawStringSafe(_headerFont, "Stats", new Vector2(_position.X + 20, skillsY), Color.White);
            skillsY += 25;

            sb.DrawStringSafe(_bodyFont, $"Level: {player.Level}", new Vector2(_position.X + 20, skillsY), Color.White);
            skillsY += 20;
            sb.DrawStringSafe(_bodyFont, $"XP: {player.Experience}", new Vector2(_position.X + 20, skillsY), Color.Gray);
            skillsY += 20;
            sb.DrawStringSafe(_bodyFont, $"Class: {player.CharacterClass}", new Vector2(_position.X + 20, skillsY), Color.Blue);
        }

        private void DrawStatRow(SpriteBatch sb, string text, float x, float y, Color color)
        {
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sbatch = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sbatch == null || _bodyFont == null) return;

            sbatch.DrawStringSafe(_bodyFont, text, new Vector2(x, y), color);
        }
    }
}