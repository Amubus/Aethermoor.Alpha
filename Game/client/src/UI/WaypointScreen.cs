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
    public class WaypointScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(300, 150);
        private Vector2 _size = new(450, 400);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private List<WaypointData> _waypoints = new();
        private int _selectedIndex;
        private string _currentZoneId = "verdant_grove";

        public string Name => "Waypoint";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 30;

        public event System.Action<string>? TeleportRequested;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
            LoadWaypoints();
        }

        private void LoadWaypoints()
        {
            _waypoints = new List<WaypointData>
            {
                new WaypointData { Id = "waypoint_verdant", Name = "Verdant Grove", ZoneId = "verdant_grove", X = 500, Y = 500, Unlocked = true },
                new WaypointData { Id = "waypoint_sunlit", Name = "Sunlit Plains", ZoneId = "sunlit_plains", X = 600, Y = 400, Unlocked = false },
                new WaypointData { Id = "waypoint_mystic", Name = "Mystic Thicket", ZoneId = "mystic_thicket", X = 400, Y = 550, Unlocked = false },
                new WaypointData { Id = "waypoint_ancient", Name = "Ancient Ruins", ZoneId = "ancient_ruins", X = 550, Y = 350, Unlocked = false },
                new WaypointData { Id = "waypoint_crystal", Name = "Crystal Caverns", ZoneId = "crystal_caverns", X = 350, Y = 400, Unlocked = false },
                new WaypointData { Id = "waypoint_shadowfell", Name = "Shadowfell Edge", ZoneId = "shadowfell_edge", X = 600, Y = 600, Unlocked = false },
                new WaypointData { Id = "waypoint_frostfire", Name = "Frostfire Peaks", ZoneId = "frostfire_peaks", X = 700, Y = 300, Unlocked = false },
                new WaypointData { Id = "waypoint_obsidian", Name = "Obsidian Citadel", ZoneId = "obsidian_citadel", X = 500, Y = 200, Unlocked = false },
            };
        }

        public void SetCurrentZone(string zoneId)
        {
            _currentZoneId = zoneId;
        }

        public void UnlockWaypoint(string waypointId)
        {
            var wp = _waypoints.FirstOrDefault(w => w.Id == waypointId);
            if (wp != null)
                wp.Unlocked = true;
        }

        public void Show()
        {
            _isVisible = true;
            _selectedIndex = 0;
        }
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

            if (keyboard.IsKeyDown(Keys.Up) && !_awaitingKeyReleaseUp)
            {
                _awaitingKeyReleaseUp = true;
                _selectedIndex = System.Math.Max(0, _selectedIndex - 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Up))
            {
                _awaitingKeyReleaseUp = false;
            }

            if (keyboard.IsKeyDown(Keys.Down) && !_awaitingKeyReleaseDown)
            {
                _awaitingKeyReleaseDown = true;
                _selectedIndex = System.Math.Min(_waypoints.Count - 1, _selectedIndex + 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Down))
            {
                _awaitingKeyReleaseDown = false;
            }

            if (keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
            {
                _awaitingKeyReleaseEnter = true;
                TryTeleport();
            }
            else if (!keyboard.IsKeyDown(Keys.Enter))
            {
                _awaitingKeyReleaseEnter = false;
            }
        }

        private bool _awaitingKeyReleaseEsc;
        private bool _awaitingKeyReleaseUp;
        private bool _awaitingKeyReleaseDown;
        private bool _awaitingKeyReleaseEnter;

        private void TryTeleport()
        {
            var selectedWaypoint = _waypoints[_selectedIndex];
            if (!selectedWaypoint.Unlocked) return;

            if (selectedWaypoint.ZoneId == _currentZoneId) return;

            TeleportRequested?.Invoke(selectedWaypoint.ZoneId);
            Hide();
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

            sb.DrawStringSafe(_titleFont, "Waypoints", new Vector2(_position.X + 20, _position.Y + 15), Color.Gold);
            sb.DrawStringSafe(_bodyFont, "Escape to close | Enter to teleport",
                new Vector2(_position.X + 20, _position.Y + 45), Color.Gray);

            var y = _position.Y + 80;
            foreach (var waypoint in _waypoints)
            {
                var isSelected = waypoint == _waypoints[_selectedIndex];
                var isCurrentZone = waypoint.ZoneId == _currentZoneId;
                
                var bgColor = isSelected ? new Color(60, 50, 30) : new Color(25, 25, 40);
                if (isCurrentZone) bgColor = new Color(30, 50, 30);
                
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 20, (int)y, (int)_size.X - 40, 35), bgColor);

                var iconColor = waypoint.Unlocked ? Color.Cyan : Color.DarkGray;
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 30, (int)y + 8, 20, 20), iconColor);

                var nameColor = !waypoint.Unlocked ? Color.DarkGray : (isCurrentZone ? Color.Lime : Color.White);
                var prefix = isCurrentZone ? "[Current] " : (waypoint.Unlocked ? "" : "[Locked] ");
                sb.DrawStringSafe(_bodyFont, prefix + waypoint.Name, new Vector2(_position.X + 60, y + 8), nameColor);

                var zoneText = waypoint.ZoneId.Replace("_", " ");
                sb.DrawStringSafe(_bodyFont, zoneText, new Vector2(_position.X + 300, y + 8), Color.Gray);

                y += 40;
            }
        }

        private void DrawBorder(SpriteBatch sb, ScreenManager sm)
        {
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 3, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 3, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
        }
    }

    public class WaypointData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string ZoneId { get; set; } = "";
        public float X { get; set; }
        public float Y { get; set; }
        public bool Unlocked { get; set; }
    }
}