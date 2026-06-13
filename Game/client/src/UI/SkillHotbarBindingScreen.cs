using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System.Linq;
using GameData = FallenEmpire.Client.GameData;
using CoreGame = FallenEmpire.Client.Core.Game;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class SkillHotbarBindingScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(300, 150);
        private Vector2 _size = new(500, 400);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private List<GameData.GameSkillDefinition> _availableSkills = new();
        private int _selectedSkillIndex;
        private int _selectedSlot = -1;

        public string Name => "SkillBinding";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 30;

        public event System.Action<string, int>? SkillBound;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show()
        {
            _isVisible = true;
            LoadAvailableSkills();
        }
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        private void LoadAvailableSkills()
        {
            _availableSkills.Clear();
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player != null)
            {
                var classSkills = GameData.SkillManager.Instance.GetSkillsForClass(player.CharacterClass);
                _availableSkills.AddRange(classSkills);
            }
        }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();

            if (keyboard.IsKeyDown(Keys.Escape) && !_awaitingKeyReleaseEsc)
            {
                _awaitingKeyReleaseEsc = true;
                Hide();
            }
            else if (!keyboard.IsKeyDown(Keys.Escape))
            {
                _awaitingKeyReleaseEsc = false;
            }

            if (keyboard.IsKeyDown(Keys.Up) && !_awaitingKeyReleaseUp)
            {
                _awaitingKeyReleaseUp = true;
                _selectedSkillIndex = System.Math.Max(0, _selectedSkillIndex - 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Up))
            {
                _awaitingKeyReleaseUp = false;
            }

            if (keyboard.IsKeyDown(Keys.Down) && !_awaitingKeyReleaseDown)
            {
                _awaitingKeyReleaseDown = true;
                _selectedSkillIndex = System.Math.Min(_availableSkills.Count - 1, _selectedSkillIndex + 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Down))
            {
                _awaitingKeyReleaseDown = false;
            }

            for (int i = 1; i <= 9; i++)
            {
                var key = (Keys)((int)Keys.D1 + i - 1);
                if (keyboard.IsKeyDown(key) && !_keyStates[i])
                {
                    _keyStates[i] = true;
                    TryBindToSlot(i);
                }
                else if (!keyboard.IsKeyDown(key))
                {
                    _keyStates[i] = false;
                }
            }

            if (keyboard.IsKeyDown(Keys.D0) && !_keyStates[0])
            {
                _keyStates[0] = true;
                TryBindToSlot(0);
            }
            else if (!keyboard.IsKeyDown(Keys.D0))
            {
                _keyStates[0] = false;
            }
        }

        private bool[] _keyStates = new bool[10];
        private bool _awaitingKeyReleaseEsc;
        private bool _awaitingKeyReleaseUp;
        private bool _awaitingKeyReleaseDown;

        private void TryBindToSlot(int slot)
        {
            if (_selectedSkillIndex >= 0 && _selectedSkillIndex < _availableSkills.Count)
            {
                var skill = _availableSkills[_selectedSkillIndex];
                SkillBound?.Invoke(skill.Id, slot);
                Hide();
            }
        }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = CoreGame.Instance?.ScreenManager;
            var sb = CoreGame.Instance?.SpriteBatch;
            if (sb == null || sm == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(20, 20, 35, 245));
            DrawBorder(sb, sm);

            sb.DrawStringSafe(_titleFont, "Bind Skill to Hotbar", 
                new Vector2(_position.X + 20, _position.Y + 15), Color.Gold);
            sb.DrawStringSafe(_bodyFont, "Select a skill, then press 1-0 to bind", 
                new Vector2(_position.X + 20, _position.Y + 45), Color.Gray);
            sb.DrawStringSafe(_bodyFont, "Escape to close", 
                new Vector2(_position.X + 20, _position.Y + 65), Color.DarkGray);

            var skillY = _position.Y + 100;
            for (int i = 0; i < _availableSkills.Count && i < 12; i++)
            {
                var skill = _availableSkills[i];
                var isSelected = i == _selectedSkillIndex;
                var bgColor = isSelected ? new Color(60, 50, 30) : new Color(30, 30, 50);
                
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 20, (int)skillY, (int)_size.X - 40, 28), bgColor);
                
                var textColor = isSelected ? Color.Yellow : Color.White;
                sb.DrawStringSafe(_bodyFont, skill.Name, 
                    new Vector2(_position.X + 30, skillY + 5), textColor);
                sb.DrawStringSafe(_bodyFont, $"MP: {skill.ManaCost} | CD: {skill.Cooldown}s", 
                    new Vector2(_position.X + 200, skillY + 5), Color.Cyan);

                skillY += 32;
            }

            sb.DrawStringSafe(_bodyFont, "Hotbar Slots: 1-9, 0", 
                new Vector2(_position.X + 20, _position.Y + _size.Y - 30), Color.DarkGray);
        }

        private void DrawBorder(SpriteBatch sb, ScreenManager sm)
        {
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 3, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 3, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
        }
    }
}