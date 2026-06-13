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
    public class CharacterSelectionScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(200, 50);
        private Vector2 _size = new(520, 580);
        private int _selectedIndex;
        private List<CharacterData> _characters = new();
        
        public string Name => "CharacterSelection";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 100;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() 
        {
            var coreGame = CoreGame.Instance;
            if (coreGame != null)
            {
                _characters = new List<CharacterData>(coreGame.CharacterManager.Characters);
                _selectedIndex = _characters.Count > 0 ? 0 : -1;
            }
        }
        public void OnHide() { }

        public void HandleInput()
        {
            var coreGame = CoreGame.Instance;
            if (coreGame == null) return;

            var keyboard = Keyboard.GetState();

            if (keyboard[Keys.Up] == KeyState.Down)
            {
                if (_characters.Count > 0)
                    _selectedIndex = (_selectedIndex - 1 + _characters.Count) % _characters.Count;
            }
            if (keyboard[Keys.Down] == KeyState.Down)
            {
                if (_characters.Count > 0)
                    _selectedIndex = (_selectedIndex + 1) % _characters.Count;
            }
            if (keyboard[Keys.Enter] == KeyState.Down)
            {
                if (_characters.Count > 0 && _selectedIndex >= 0)
                {
                    coreGame.CharacterManager.SelectCharacter(_characters[_selectedIndex].Id);
                    coreGame.ChangeGameState(GameState.Playing);
                }
            }
            if (keyboard[Keys.C] == KeyState.Down)
            {
                coreGame.ShowClassSelection();
            }
            if (keyboard[Keys.Escape] == KeyState.Down || keyboard[Keys.Back] == KeyState.Down)
            {
                coreGame.ShowLogin();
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
            sb.DrawStringSafe(sm.TitleFont, "Select Character", new Vector2(titleX - 80, _position.Y + 15), Color.Gold);

            int startY = (int)_position.Y + 60;
            var charX = (int)_position.X + 30;

            if (_characters.Count == 0)
            {
                sb.DrawStringSafe(sm.BodyFont, "No characters yet", new Vector2(charX, startY + 20), Color.Gray);
                sb.DrawStringSafe(sm.BodyFont, "Press C to create a new character", new Vector2(charX, startY + 50), Color.Cyan);
            }
            else
            {
                sb.DrawStringSafe(sm.HeaderFont, $" {_characters.Count} Character(s) ", new Vector2(charX, startY), Color.Yellow);
                startY += 35;

                for (int i = 0; i < _characters.Count; i++)
                {
                    var isSelected = i == _selectedIndex;
                    var color = isSelected ? Color.Yellow : Color.White;
                    var bgColor = isSelected ? new Color(60, 60, 80, 180) : new Color(30, 30, 40, 0);
                    
                    sb.Draw(sm.PixelTexture, new Rectangle(charX, startY - 5, (int)_size.X - 60, 50), bgColor);
                    sb.DrawStringSafe(sm.HeaderFont, _characters[i].Name, new Vector2(charX + 10, startY), color);
                    sb.DrawStringSafe(sm.BodyFont, $"Lv.{_characters[i].Level} {_characters[i].CharacterClass}", new Vector2(charX + 10, startY + 25), Color.Gray);
                    
                    startY += 55;
                }
            }

            int footerY = (int)_position.Y + (int)_size.Y - 40;
            sb.DrawStringSafe(sm.BodyFont, "[Enter] Play   [C] Create   [Escape] Back", new Vector2(_position.X + 30, footerY), Color.Gray);
        }
    }
}