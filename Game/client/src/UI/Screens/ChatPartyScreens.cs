using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using System.Collections.Generic;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.World;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.UI.Screens
{
    public class MapScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(100, 50);
        private Vector2 _size = new(800, 600);
        private Biome? _selectedBiome;

        public string Name => "Map";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 20;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(10, 10, 20, 240));
            sb.DrawString(sm.TitleFont, "World Map", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var mapX = (int)_position.X + 20;
            var mapY = (int)_position.Y + 50;
            var mapW = 500;
            var mapH = 500;

            sb.Draw(sm.PixelTexture, new Rectangle(mapX, mapY, mapW, mapH), new Color(5, 5, 15));

            var world = WorldManager.Instance;
            foreach (var biome in world.Biomes)
            {
                var bx = mapX + (int)(biome.Position.X * 0.1);
                var by = mapY + (int)(biome.Position.Y * 0.1);
                var color = GetBiomeColor(biome);
                sb.Draw(sm.PixelTexture, new Rectangle(bx, by, 25, 25), color);
            }

            // Minimap
            var miniX = (int)_position.X + 540;
            var miniY = (int)_position.Y + 50;
            sb.Draw(sm.PixelTexture, new Rectangle(miniX, miniY, 150, 150), new Color(20, 20, 30));
            sb.DrawString(sm.BodyFont, "Minimap", new Vector2(miniX + 50, miniY + 60), Color.Gray);

            // Location info
            var infoX = (int)_position.X + 540;
            var infoY = (int)_position.Y + 220;
            sb.Draw(sm.PixelTexture, new Rectangle(infoX, infoY, 240, 150), new Color(30, 30, 40));
            sb.DrawString(sm.HeaderFont, "Current Zone", new Vector2(infoX + 20, infoY + 10), Color.Yellow);
        }

        private Color GetBiomeColor(Biome biome)
        {
            return biome.Id switch
            {
                "verdant_glades" => Color.LimeGreen,
                "crimson_wastes" => Color.Red,
                "frosthold" => Color.Cyan,
                "shadowfen" => Color.Purple,
                "obsidian_peaks" => Color.Gray,
                "sunken_isles" => Color.Blue,
                _ => Color.DarkGray
            };
        }
    }

    public class ChatScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(20, 400);
        private Vector2 _size = new(500, 250);
        private List<ChatMessage> _messages = new();
        private string _inputText = "";
        private int _selectedChannel;

        public string Name => "Chat";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 5;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(0, 0, 0, 180));

            var y = _position.Y + _size.Y - 30;
            foreach (var msg in _messages)
            {
                var color = GetChannelColor(msg.Channel);
                sb.DrawString(sm.ChatFont, $"[{msg.Channel}] {msg.Sender}: {msg.Text}", new Vector2(_position.X + 10, y), color);
                y -= 16;
            }

            sb.DrawString(sm.ChatFont, "> " + _inputText, new Vector2(_position.X + 10, _position.Y + _size.Y - 20), Color.White);
        }

        private Color GetChannelColor(ChatChannel channel)
        {
            return channel switch
            {
                ChatChannel.Global => Color.White,
                ChatChannel.Party => Color.LimeGreen,
                ChatChannel.Guild => Color.Cyan,
                ChatChannel.Trade => Color.Yellow,
                ChatChannel.System => Color.Red,
                _ => Color.Gray
            };
        }

        public void AddMessage(string text, string sender, ChatChannel channel)
        {
            _messages.Add(new ChatMessage { Text = text, Sender = sender, Channel = channel });
            if (_messages.Count > 20) _messages.RemoveAt(0);
        }
    }

    public class ChatMessage
    {
        public string Text { get; set; } = "";
        public string Sender { get; set; } = "";
        public ChatChannel Channel { get; set; }
    }

    public enum ChatChannel
    {
        Global, Party, Guild, Trade, System
    }

    public class PartyScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(300, 150);
        private Vector2 _size = new(400, 350);
        private List<PartyMemberDisplay> _members = new();

        public string Name => "Party";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 10;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            sb.DrawString(sm.TitleFont, "Party", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);
            sb.DrawString(sm.BodyFont, $"{_members.Count}/6", new Vector2(_position.X + _size.X - 60, _position.Y + 15), Color.Gray);
        }
    }

    public class PartyMemberDisplay
    {
        public string Name { get; set; } = "";
        public int Level { get; set; }
        public string Class { get; set; } = "";
        public float Health { get; set; }
        public float MaxHealth { get; set; }
        public bool IsOnline { get; set; }
    }
}
