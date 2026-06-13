using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using GameData = FallenEmpire.Client.GameData;
using CoreGame = FallenEmpire.Client.Core.Game;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class WorldMapScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(100, 50);
        private Vector2 _size = new(900, 600);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private List<ZoneNode> _zoneNodes = new();
        private ZoneNode? _selectedZone;
        private int _zoomLevel = 1;

        public string Name => "WorldMap";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 30;

        public event System.Action<string>? ZoneSelected;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
            LoadZoneNodes();
        }

        private void LoadZoneNodes()
        {
            _zoneNodes = new List<ZoneNode>
            {
                new ZoneNode { Id = "verdant_grove", Name = "Verdant Grove", X = 450, Y = 350, Level = "1-5", Biome = "Forest" },
                new ZoneNode { Id = "sunlit_plains", Name = "Sunlit Plains", X = 550, Y = 320, Level = "3-7", Biome = "Plains" },
                new ZoneNode { Id = "mystic_thicket", Name = "Mystic Thicket", X = 380, Y = 380, Level = "5-9", Biome = "Swamp" },
                new ZoneNode { Id = "ancient_ruins", Name = "Ancient Ruins", X = 480, Y = 280, Level = "8-12", Biome = "Dungeon" },
                new ZoneNode { Id = "crystal_caverns", Name = "Crystal Caverns", X = 350, Y = 300, Level = "10-15", Biome = "Cave" },
                new ZoneNode { Id = "shadowfell_edge", Name = "Shadowfell Edge", X = 520, Y = 400, Level = "12-18", Biome = "Dark" },
                new ZoneNode { Id = "frostfire_peaks", Name = "Frostfire Peaks", X = 600, Y = 250, Level = "15-20", Biome = "Mountain" },
                new ZoneNode { Id = "obsidian_citadel", Name = "Obsidian Citadel", X = 450, Y = 200, Level = "20-25", Biome = "Boss" },
            };
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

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

            if (keyboard.IsKeyDown(Keys.Tab) && !_awaitingKeyReleaseTab)
            {
                _awaitingKeyReleaseTab = true;
                Hide();
            }
            else if (!keyboard.IsKeyDown(Keys.Tab))
            {
                _awaitingKeyReleaseTab = false;
            }

            if (keyboard.IsKeyDown(Keys.Add) || keyboard.IsKeyDown(Keys.OemPlus))
            {
                _zoomLevel = System.Math.Min(3, _zoomLevel + 1);
            }
            if (keyboard.IsKeyDown(Keys.Subtract) || keyboard.IsKeyDown(Keys.OemMinus))
            {
                _zoomLevel = System.Math.Max(1, _zoomLevel - 1);
            }

            var mouse = Mouse.GetState();
            var mousePos = new Point(mouse.X, mouse.Y);

            foreach (var zone in _zoneNodes)
            {
                var zoneRect = new Rectangle(
                    (int)(_position.X + zone.X * _zoomLevel - 15),
                    (int)(_position.Y + zone.Y * _zoomLevel - 15),
                    30, 30);
                
                if (zoneRect.Contains(mousePos) && mouse.LeftButton == ButtonState.Pressed && !_awaitingMouse)
                {
                    _awaitingMouse = true;
                    _selectedZone = zone;
                }
            }

            if (mouse.LeftButton == ButtonState.Released)
            {
                _awaitingMouse = false;
            }

            if (_selectedZone != null && keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
            {
                _awaitingKeyReleaseEnter = true;
                ZoneSelected?.Invoke(_selectedZone.Id);
                Hide();
            }
            else if (!keyboard.IsKeyDown(Keys.Enter))
            {
                _awaitingKeyReleaseEnter = false;
            }
        }

        private bool _awaitingKeyReleaseEsc;
        private bool _awaitingKeyReleaseTab;
        private bool _awaitingKeyReleaseEnter;
        private bool _awaitingMouse;

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = CoreGame.Instance?.ScreenManager;
            var sb = CoreGame.Instance?.SpriteBatch;
            if (sb == null || sm == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(10, 10, 20, 250));
            DrawBorder(sb, sm);

            sb.DrawStringSafe(_titleFont, "World Map", 
                new Vector2(_position.X + 20, _position.Y + 15), Color.Gold);
            sb.DrawStringSafe(_bodyFont, "Tab/Escape to close | Click zone + Enter to travel", 
                new Vector2(_position.X + 20, _position.Y + 50), Color.Gray);

            DrawZoneConnections(sb, sm);
            DrawZoneNodes(sb, sm);
            DrawZoneDetails(sb, sm);
        }

        private void DrawZoneConnections(SpriteBatch sb, ScreenManager sm)
        {
            var connections = new (string from, string to)[]
            {
                ("verdant_grove", "sunlit_plains"),
                ("verdant_grove", "mystic_thicket"),
                ("sunlit_plains", "ancient_ruins"),
                ("mystic_thicket", "crystal_caverns"),
                ("ancient_ruins", "crystal_caverns"),
                ("sunlit_plains", "frostfire_peaks"),
                ("mystic_thicket", "shadowfell_edge"),
                ("ancient_ruins", "obsidian_citadel"),
                ("frostfire_peaks", "obsidian_citadel"),
            };

            foreach (var (from, to) in connections)
            {
                var fromZone = _zoneNodes.FirstOrDefault(z => z.Id == from);
                var toZone = _zoneNodes.FirstOrDefault(z => z.Id == to);
                if (fromZone != null && toZone != null)
                {
                    var startX = _position.X + fromZone.X * _zoomLevel;
                    var startY = _position.Y + fromZone.Y * _zoomLevel + 60;
                    var endX = _position.X + toZone.X * _zoomLevel;
                    var endY = _position.Y + toZone.Y * _zoomLevel + 60;
                    
                    sb.Draw(sm.PixelTexture, new Rectangle((int)startX, (int)startY, 
                        (int)(endX - startX), 2), new Color(80, 80, 100));
                }
            }
        }

        private void DrawZoneNodes(SpriteBatch sb, ScreenManager sm)
        {
            var mouse = Mouse.GetState();
            var mousePos = new Point(mouse.X, mouse.Y);

            foreach (var zone in _zoneNodes)
            {
                var x = (int)(_position.X + zone.X * _zoomLevel);
                var y = (int)(_position.Y + zone.Y * _zoomLevel + 60);
                
                var rect = new Rectangle(x - 15, y - 15, 30, 30);
                var isHovered = rect.Contains(mousePos);
                var isSelected = _selectedZone?.Id == zone.Id;

                var color = zone.Biome switch
                {
                    "Forest" => Color.LimeGreen,
                    "Plains" => Color.Yellow,
                    "Swamp" => Color.Purple,
                    "Dungeon" => Color.Gray,
                    "Cave" => Color.Cyan,
                    "Dark" => new Color(80, 40, 120),
                    "Mountain" => Color.White,
                    "Boss" => Color.Red,
                    _ => Color.Gray
                };

                if (isSelected) color = Color.Gold;
                else if (isHovered) color = Color.Lerp(color, Color.White, 0.5f);

                sb.Draw(sm.PixelTexture, rect, color);
                sb.Draw(sm.PixelTexture, new Rectangle(x - 15, y - 15, 30, 2), Color.White);
                sb.Draw(sm.PixelTexture, new Rectangle(x - 15, y - 15, 2, 30), Color.White);
            }
        }

        private void DrawZoneDetails(SpriteBatch sb, ScreenManager sm)
        {
            if (_selectedZone == null) return;

            var detailX = _position.X + _size.X - 220;
            var detailY = _position.Y + 100;

            sb.Draw(sm.PixelTexture, new Rectangle((int)detailX, (int)detailY, 200, 180), new Color(20, 20, 35, 240));
            sb.Draw(sm.PixelTexture, new Rectangle((int)detailX, (int)detailY, 200, 3), new Color(140, 120, 80));

            sb.DrawStringSafe(_titleFont, _selectedZone.Name, new Vector2(detailX + 10, detailY + 10), Color.Gold);
            sb.DrawStringSafe(_bodyFont, $"Level: {_selectedZone.Level}", new Vector2(detailX + 10, detailY + 45), Color.White);
            sb.DrawStringSafe(_bodyFont, $"Biome: {_selectedZone.Biome}", new Vector2(detailX + 10, detailY + 70), Color.Cyan);
            sb.DrawStringSafe(_bodyFont, "Press ENTER", new Vector2(detailX + 10, detailY + 110), Color.Yellow);
            sb.DrawStringSafe(_bodyFont, "to travel", new Vector2(detailX + 10, detailY + 130), Color.Yellow);
        }

        private void DrawBorder(SpriteBatch sb, ScreenManager sm)
        {
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 3, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 3, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
        }
    }

    public class ZoneNode
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public float X { get; set; }
        public float Y { get; set; }
        public string Level { get; set; } = "";
        public string Biome { get; set; } = "";
    }
}