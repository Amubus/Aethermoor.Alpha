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
    public class CodexScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(100, 50);
        private Vector2 _size = new(800, 550);
        private int _selectedCategory;
        private int _selectedEntry;
        private List<string> _categories = new();
        private List<CodexEntry> _entries = new();
        private CodexManager _codex = null!;
        private int _searchMode;
        private string _searchText = "";
        
        public string Name => "Codex";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 50;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) 
        {
            _codex = CodexManager.Instance;
            _codex.Initialize();
            _categories = _codex.GetCategories();
        }
        
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() 
        {
            if (_categories.Count > 0)
                LoadCategory(_categories[0]);
        }
        public void OnHide() { }

        private void LoadCategory(string category)
        {
            _entries = _codex.GetEntriesByCategory(category);
            _selectedEntry = 0;
        }

        public void HandleInput()
        {
            var coreGame = CoreGame.Instance;
            if (coreGame == null) return;

            var keyboard = Keyboard.GetState();

            if (_searchMode == 1)
            {
                var keys = keyboard.GetPressedKeys();
                if (keys.Length > 0 && keys[0] != Keys.Back && keys[0] != Keys.LeftShift && keys[0] != Keys.RightShift)
                {
                    _searchText += keys[0].ToString().ToLower();
                }
                if (keyboard[Keys.Back] == KeyState.Down && _searchText.Length > 0)
                {
                    _searchText = _searchText.Substring(0, _searchText.Length - 1);
                }
                if (keyboard[Keys.Enter] == KeyState.Down)
                {
                    if (!string.IsNullOrEmpty(_searchText))
                    {
                        _entries = _codex.Search(_searchText);
                        _searchMode = 2;
                    }
                    _searchMode = 0;
                }
                if (keyboard[Keys.Escape] == KeyState.Down)
                {
                    _searchMode = 0;
                    _searchText = "";
                    if (_categories.Count > 0)
                        LoadCategory(_categories[_selectedCategory]);
                }
                return;
            }

            if (keyboard[Keys.Up] == KeyState.Down)
            {
                if (_searchMode == 0)
                    _selectedEntry = (_selectedEntry - 1 + _entries.Count) % _entries.Count;
            }
            if (keyboard[Keys.Down] == KeyState.Down)
            {
                if (_searchMode == 0)
                    _selectedEntry = (_selectedEntry + 1) % _entries.Count;
            }
            if (keyboard[Keys.Left] == KeyState.Down)
            {
                _selectedCategory = (_selectedCategory - 1 + _categories.Count) % _categories.Count;
                LoadCategory(_categories[_selectedCategory]);
            }
            if (keyboard[Keys.Right] == KeyState.Down)
            {
                _selectedCategory = (_selectedCategory + 1) % _categories.Count;
                LoadCategory(_categories[_selectedCategory]);
            }
            if (keyboard[Keys.F] == KeyState.Down)
            {
                _searchMode = 1;
                _searchText = "";
            }
            if (keyboard[Keys.Escape] == KeyState.Down || keyboard[Keys.I] == KeyState.Down)
            {
                coreGame.ToggleCodex();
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
            
            sb.DrawString(sm.TitleFont, "Codex", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);
            sb.DrawString(sm.BodyFont, "[F] Search  [Esc] Close", new Vector2(_position.X + _size.X - 180, _position.Y + 15), Color.Gray);

            int catX = (int)_position.X + 20;
            int catY = (int)_position.Y + 50;
            sb.DrawString(sm.HeaderFont, "Categories:", new Vector2(catX, catY), Color.Yellow);
            catY += 25;

            for (int i = 0; i < _categories.Count; i++)
            {
                var isSelected = i == _selectedCategory;
                var color = isSelected ? Color.Gold : Color.White;
                var prefix = isSelected ? ">" : " ";
                sb.DrawString(sm.BodyFont, $"{prefix} {_categories[i]}", new Vector2(catX, catY), color);
                catY += 20;
            }

            int entryX = (int)_position.X + 200;
            int entryY = (int)_position.Y + 50;
            sb.DrawString(sm.HeaderFont, "Entries:", new Vector2(entryX, entryY), Color.Yellow);
            entryY += 25;

            if (_searchMode == 1)
            {
                sb.DrawString(sm.BodyFont, "Search: " + _searchText + "_", new Vector2(entryX, entryY), Color.Cyan);
                entryY += 25;
                sb.DrawString(sm.BodyFont, "[Enter] Confirm  [Esc] Cancel", new Vector2(entryX, entryY), Color.Gray);
                return;
            }

            for (int i = 0; i < Math.Min(15, _entries.Count); i++)
            {
                var entryIndex = i + _selectedEntry < _entries.Count ? i + _selectedEntry : i;
                if (entryIndex >= _entries.Count) break;
                
                var entry = _entries[entryIndex];
                var isSelected = i == 0;
                var color = isSelected ? Color.Gold : Color.White;
                var tierColor = entry.Tier == 1 ? Color.Gray : (entry.Tier == 2 ? Color.Green : Color.Cyan);
                
                sb.DrawString(sm.BodyFont, entry.Title, new Vector2(entryX, entryY), color);
                sb.DrawString(sm.HeaderFont, $"[T{entry.Tier}]", new Vector2(entryX + 200, entryY), tierColor);
                entryY += 22;
            }

            if (_entries.Count > 0 && _selectedEntry < _entries.Count)
            {
                var selectedEntry = _entries[_selectedEntry];
                int contentX = (int)_position.X + 450;
                int contentY = (int)_position.Y + 50;
                
                sb.Draw(sm.PixelTexture, new Rectangle(contentX - 10, contentY - 10, (int)_size.X - 460, (int)_size.Y - 60), new Color(20, 20, 30, 180));
                
                sb.DrawString(sm.HeaderFont, selectedEntry.Title, new Vector2(contentX, contentY), Color.Gold);
                contentY += 30;
                
                var lines = WrapText(sm.BodyFont, selectedEntry.Content, (int)_size.X - 480);
                foreach (var line in lines)
                {
                    sb.DrawString(sm.BodyFont, line, new Vector2(contentX, contentY), Color.LightGray);
                    contentY += 20;
                    if (contentY > _position.Y + _size.Y - 30) break;
                }
            }

            int footerY = (int)_position.Y + (int)_size.Y - 25;
            sb.DrawString(sm.BodyFont, "[Arrow Keys] Navigate  [F] Search", new Vector2(_position.X + 20, footerY), Color.Gray);
        }

        private List<string> WrapText(SpriteFont font, string text, int maxWidth)
        {
            var lines = new List<string>();
            var words = text.Split(' ');
            var currentLine = "";
            
            foreach (var word in words)
            {
                var testLine = currentLine.Length == 0 ? word : currentLine + " " + word;
                var size = font.MeasureString(testLine);
                
                if (size.X > maxWidth && currentLine.Length > 0)
                {
                    lines.Add(currentLine);
                    currentLine = word;
                }
                else
                {
                    currentLine = testLine;
                }
            }
            
            if (currentLine.Length > 0)
                lines.Add(currentLine);
            
            return lines;
        }
    }
}