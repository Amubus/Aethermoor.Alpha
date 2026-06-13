using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System;
using System.Linq;
using CoreGame = FallenEmpire.Client.Core.Game;
using FallenEmpire.Client.Entities;
using GameData = FallenEmpire.Client.GameData;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI.Screens
{
    public class GameChatScreen : IScreen
    {
        private bool _isVisible = true;
        private Vector2 _position = new(10, 350);
        private Vector2 _size = new(400, 180);
        private List<GameChatMessage> _messages = new();
        private List<GameChatMessage> _allMessages = new();
        private int _maxMessages = 8;
        private string _inputBuffer = "";
        private bool _isTyping;
        private int _selectedChannel;
        private SpriteFont? _font;
        private string[] _channels = { "All", "Local", "Party", "Guild", "Trade" };

        public string Name => "GameChat";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 25;

        public event EventHandler<string>? MessageSent;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _font = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
            AddMessage("System", "Welcome to The Fallen Empire!", GameChatType.System);
            AddMessage("System", "Press Enter to chat, Escape to close", GameChatType.System);
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();

            if (keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
            {
                _awaitingKeyReleaseEnter = true;
                if (_isTyping)
                    SendMessage();
                else
                    _isTyping = true;
            }
            else if (!keyboard.IsKeyDown(Keys.Enter))
            {
                _awaitingKeyReleaseEnter = false;
            }

            if (keyboard.IsKeyDown(Keys.Escape) && !_awaitingKeyReleaseEsc)
            {
                _awaitingKeyReleaseEsc = true;
                if (_isTyping)
                {
                    _isTyping = false;
                    _inputBuffer = "";
                }
            }
            else if (!keyboard.IsKeyDown(Keys.Escape))
            {
                _awaitingKeyReleaseEsc = false;
            }

            if (keyboard.IsKeyDown(Keys.Tab) && !_awaitingKeyReleaseTab && !_isTyping)
            {
                _awaitingKeyReleaseTab = true;
                _selectedChannel = (_selectedChannel + 1) % _channels.Length;
                FilterByChannel();
            }
            else if (!keyboard.IsKeyDown(Keys.Tab))
            {
                _awaitingKeyReleaseTab = false;
            }
        }

        private bool _awaitingKeyReleaseEnter;
        private bool _awaitingKeyReleaseEsc;
        private bool _awaitingKeyReleaseTab;

        public void Update(float deltaTime)
        {
            if (!_isTyping) return;
            
            var keyboard = Keyboard.GetState();
            var keys = keyboard.GetPressedKeys();
            
            foreach (var key in keys)
            {
                if (key == Keys.Space)
                    _inputBuffer += " ";
                else if (key == Keys.Back && _inputBuffer.Length > 0)
                    _inputBuffer = _inputBuffer[..^1];
                else if (key >= Keys.A && key <= Keys.Z)
                    _inputBuffer += (keyboard.IsKeyDown(Keys.LeftShift) || keyboard.IsKeyDown(Keys.RightShift)) 
                        ? key.ToString() : key.ToString().ToLower();
                else if (key >= Keys.D0 && key <= Keys.D9)
                    _inputBuffer += key.ToString().Replace("D", "");
                else if (key >= Keys.NumPad0 && key <= Keys.NumPad9)
                    _inputBuffer += key.ToString().Replace("NumPad", "");
            }
        }

        private void SendMessage()
        {
            if (string.IsNullOrWhiteSpace(_inputBuffer)) return;

            var channel = _channels[_selectedChannel];
            var playerName = PlayerController.Instance?.Name ?? "Player";
            
            AddMessage(playerName, _inputBuffer, GameChatType.All);
            MessageSent?.Invoke(this, $"[{channel}] {playerName}: {_inputBuffer}");
            
            _inputBuffer = "";
            _isTyping = false;
        }

        public void AddMessage(string sender, string text, GameChatType type)
        {
            var message = new GameChatMessage
            {
                Sender = sender,
                Text = text,
                Type = type,
                Timestamp = DateTime.Now
            };
            
            _allMessages.Add(message);
            
            if (ShouldShowMessage(type))
            {
                _messages.Add(message);
                while (_messages.Count > _maxMessages)
                    _messages.RemoveAt(0);
            }
        }

        private bool ShouldShowMessage(GameChatType type)
        {
            if (_selectedChannel == 0) return true;
            return type switch
            {
                GameChatType.Local => _selectedChannel == 1,
                GameChatType.Party => _selectedChannel == 2,
                GameChatType.Guild => _selectedChannel == 3,
                GameChatType.Trade => _selectedChannel == 4,
                GameChatType.System => true,
                _ => false
            };
        }

        private void FilterByChannel()
        {
            _messages.Clear();
            foreach (var msg in _allMessages.TakeLast(100))
            {
                if (ShouldShowMessage(msg.Type))
                    _messages.Add(msg);
            }
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = CoreGame.Instance?.ScreenManager;
            var sb = CoreGame.Instance?.SpriteBatch;
            if (sb == null || sm == null || _font == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 220));

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, 2), new Color(80, 60, 40));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                2, (int)_size.Y), new Color(80, 60, 40));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 2, (int)_position.Y,
                2, (int)_size.Y), new Color(80, 60, 40));

            sb.DrawStringSafe(_font!, $"[{_channels[_selectedChannel]}]", 
                new Vector2(_position.X + 5, _position.Y + 5), Color.Gold);

            var msgY = _position.Y + 25;
            foreach (var msg in _messages)
            {
                var color = GetMessageColor(msg.Type);
                var prefix = msg.Type == GameChatType.System ? "" : $"[{msg.Sender}]: ";
                var fullText = prefix + msg.Text;
                
                var truncated = fullText;
                while (_font.MeasureString(truncated).X > _size.X - 20 && truncated.Length > 0)
                    truncated = truncated[..^1];

                sb.DrawStringSafe(_font!, truncated, new Vector2(_position.X + 5, msgY), color);
                msgY += 18;
            }

            if (_isTyping)
            {
                var inputY = _position.Y + _size.Y - 25;
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 2, (int)inputY,
                    (int)_size.X - 4, 20), new Color(30, 30, 50));
                
                var inputText = $"> {_inputBuffer}_";
                sb.DrawStringSafe(_font!, inputText, new Vector2(_position.X + 5, inputY + 3), Color.White);
            }
        }

        private Color GetMessageColor(GameChatType type)
        {
            return type switch
            {
                GameChatType.System => Color.Yellow,
                GameChatType.All => Color.White,
                GameChatType.Local => Color.LightGray,
                GameChatType.Party => Color.Cyan,
                GameChatType.Guild => Color.Lime,
                GameChatType.Trade => Color.Orange,
                GameChatType.Combat => Color.Red,
                GameChatType.Loot => Color.Gold,
                _ => Color.White
            };
        }
    }

    public class GameChatMessage
    {
        public string Sender { get; set; } = "";
        public string Text { get; set; } = "";
        public GameChatType Type { get; set; }
        public DateTime Timestamp { get; set; }
    }

    public enum GameChatType
    {
        All, Local, Party, Guild, Trade, System, Combat, Loot
    }

    public class GamePartyScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(500, 200);
        private Vector2 _size = new(300, 250);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private int _selectedMember;

        public string Name => "GameParty";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 14;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();
            
            if (keyboard.IsKeyDown(Keys.P) && !_awaitingKeyReleaseP)
            {
                _awaitingKeyReleaseP = true;
                Toggle();
            }
            else if (!keyboard.IsKeyDown(Keys.P))
            {
                _awaitingKeyReleaseP = false;
            }

            if (!_isVisible) return;

            if (keyboard.IsKeyDown(Keys.Up) && !_awaitingKeyReleaseUp)
            {
                _awaitingKeyReleaseUp = true;
                var maxIndex = GameData.PartyManager.Instance.Members.Count - 1;
                if (maxIndex > 0)
                    _selectedMember = System.Math.Max(0, _selectedMember - 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Up))
            {
                _awaitingKeyReleaseUp = false;
            }

            if (keyboard.IsKeyDown(Keys.Down) && !_awaitingKeyReleaseDown)
            {
                _awaitingKeyReleaseDown = true;
                var maxIndex = GameData.PartyManager.Instance.Members.Count - 1;
                if (maxIndex > 0)
                    _selectedMember = System.Math.Min(maxIndex, _selectedMember + 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Down))
            {
                _awaitingKeyReleaseDown = false;
            }

            if (keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
            {
                _awaitingKeyReleaseEnter = true;
                TryKickSelected();
            }
            else if (!keyboard.IsKeyDown(Keys.Enter))
            {
                _awaitingKeyReleaseEnter = false;
            }
        }

        private bool _awaitingKeyReleaseP;
        private bool _awaitingKeyReleaseUp;
        private bool _awaitingKeyReleaseDown;
        private bool _awaitingKeyReleaseEnter;

        private void TryKickSelected()
        {
            var playerId = PlayerController.Instance?.Player?.Id;
            if (playerId == null) return;

            if (GameData.PartyManager.Instance.PartyLeaderId == playerId && 
                GameData.PartyManager.Instance.Members.Count > 0 &&
                _selectedMember < GameData.PartyManager.Instance.Members.Count)
            {
                var selectedMember = GameData.PartyManager.Instance.Members[_selectedMember];
                if (selectedMember.Id != playerId)
                {
                    GameData.PartyManager.Instance.KickPlayer(selectedMember.Id);
                }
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
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            DrawBorder(sb, sm);

            sb.DrawStringSafe(_titleFont, "Party", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var partyManager = GameData.PartyManager.Instance;
            if (!partyManager.InParty)
            {
                sb.DrawStringSafe(_bodyFont, "You are not in a party", 
                    new Vector2(_position.X + 20, _position.Y + 50), Color.Gray);
                sb.DrawStringSafe(_bodyFont, "Press P to create/join party", 
                    new Vector2(_position.X + 20, _position.Y + 80), Color.DarkGray);
                return;
            }

            var memberY = _position.Y + 50;
            var members = partyManager.Members;

            for (int i = 0; i < members.Count; i++)
            {
                var member = members[i];
                var isSelected = i == _selectedMember;
                var isLeader = member.Id == partyManager.PartyLeaderId;
                var playerId = PlayerController.Instance?.Player?.Id;
                var canKick = isLeader && member.Id != playerId;

                var bgColor = isSelected ? new Color(50, 50, 70) : new Color(30, 30, 50);
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 10, (int)memberY, (int)_size.X - 20, 35), bgColor);

                var nameColor = member.IsOnline ? Color.White : Color.DarkGray;
                var leaderPrefix = isLeader ? "[L] " : "    ";
                sb.DrawStringSafe(_bodyFont!, leaderPrefix + member.Name, 
                    new Vector2(_position.X + 15, memberY + 2), nameColor);

                var classText = $"Lv.{member.Level} {member.Class}";
                sb.DrawStringSafe(_bodyFont!, classText, 
                    new Vector2(_position.X + 15, memberY + 18), Color.Gray);

                var barX = _position.X + 180;
                sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)memberY + 5, 60, 10), new Color(40, 10, 10));
                sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)memberY + 5, (int)(60 * member.HealthPercent), 10), Color.Red);

                sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)memberY + 17, 60, 10), new Color(10, 10, 40));
                sb.Draw(sm.PixelTexture, new Rectangle((int)barX, (int)memberY + 17, (int)(60 * member.ManaPercent), 10), Color.Blue);

                if (canKick && isSelected)
                {
                    sb.DrawStringSafe(_bodyFont!, "[Kick]", 
                        new Vector2(_position.X + _size.X - 55, memberY + 10), Color.Red);
                }

                memberY += 40;
            }

            sb.DrawStringSafe(_bodyFont!, $"Party Size: {members.Count}/6", 
                new Vector2(_position.X + 20, _position.Y + _size.Y - 30), Color.DarkGray);
        }

        private void DrawBorder(SpriteBatch sb, ScreenManager sm)
        {
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, 2), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 2, (int)_size.X, 2), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 2, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 2, (int)_position.Y, 2, (int)_size.Y), new Color(140, 120, 80));
        }
    }
}