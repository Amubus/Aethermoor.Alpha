using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using GameData = FallenEmpire.Client.GameData;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class NPCHUD : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(300, 200);
        private Vector2 _size = new(400, 300);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private GameData.NPCData? _currentNPC;
        private int _selectedOption;
        private List<string> _options = new();
        private bool _awaitingKeyReleaseN;

        public string Name => "NPCHUD";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 20;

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

            if (keyboard.IsKeyDown(Keys.N) && !_awaitingKeyReleaseN)
            {
                _awaitingKeyReleaseN = true;
                TryInteractWithNearestNPC();
            }
            else if (!keyboard.IsKeyDown(Keys.N))
            {
                _awaitingKeyReleaseN = false;
            }

            if (!_isVisible || _currentNPC == null) return;

            if (keyboard.IsKeyDown(Keys.Up) && !_awaitingKeyReleaseUp)
            {
                _awaitingKeyReleaseUp = true;
                _selectedOption = Math.Max(0, _selectedOption - 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Up))
            {
                _awaitingKeyReleaseUp = false;
            }

            if (keyboard.IsKeyDown(Keys.Down) && !_awaitingKeyReleaseDown)
            {
                _awaitingKeyReleaseDown = true;
                _selectedOption = Math.Min(_options.Count - 1, _selectedOption + 1);
            }
            else if (!keyboard.IsKeyDown(Keys.Down))
            {
                _awaitingKeyReleaseDown = false;
            }

            if (keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
            {
                _awaitingKeyReleaseEnter = true;
                ExecuteSelectedOption();
            }
            else if (!keyboard.IsKeyDown(Keys.Enter))
            {
                _awaitingKeyReleaseEnter = false;
            }

            if (keyboard.IsKeyDown(Keys.Escape) && !_awaitingKeyReleaseEsc)
            {
                _awaitingKeyReleaseEsc = true;
                Hide();
                _currentNPC = null;
            }
            else if (!keyboard.IsKeyDown(Keys.Escape))
            {
                _awaitingKeyReleaseEsc = false;
            }
        }

        private bool _awaitingKeyReleaseUp;
        private bool _awaitingKeyReleaseDown;
        private bool _awaitingKeyReleaseEnter;
        private bool _awaitingKeyReleaseEsc;

        private void TryInteractWithNearestNPC()
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance;
            if (player == null) return;

            var zoneId = "verdant_grove";
            var npcsInZone = GameData.NPCManager.Instance.GetNPCsInZone(zoneId);
            
            const float interactRange = 80f;
            GameData.NPCData? nearestNPC = null;
            float nearestDist = float.MaxValue;

            foreach (var npc in npcsInZone)
            {
                var dist = Vector2.Distance(player.Position, npc.Position);
                if (dist < interactRange && dist < nearestDist)
                {
                    nearestDist = dist;
                    nearestNPC = npc;
                }
            }

            if (nearestNPC != null)
            {
                OpenNPCDialog(nearestNPC);
            }
        }

        public void OpenNPCDialog(GameData.NPCData npc)
        {
            _currentNPC = npc;
            _options.Clear();
            _selectedOption = 0;

            switch (npc.Type)
            {
                case GameData.NPCTypes.Vendor:
                    _options.Add("Buy Items");
                    _options.Add("Sell Items");
                    _options.Add("Talk");
                    break;
                case GameData.NPCTypes.QuestGiver:
                    _options.Add("View Quests");
                    _options.Add("Talk");
                    break;
                case GameData.NPCTypes.Smith:
                    _options.Add("Repair Equipment");
                    _options.Add("Upgrade Weapons");
                    _options.Add("Upgrade Armor");
                    _options.Add("Talk");
                    break;
                case GameData.NPCTypes.Enchanter:
                    _options.Add("Enchant Weapon");
                    _options.Add("Enchant Armor");
                    _options.Add("Socket Gems");
                    _options.Add("Talk");
                    break;
                case GameData.NPCTypes.Trainer:
                    _options.Add("Train Skills");
                    _options.Add("Train Attributes");
                    _options.Add("Talk");
                    break;
                case GameData.NPCTypes.Banker:
                    _options.Add("Deposit Gold");
                    _options.Add("Withdraw Gold");
                    _options.Add("Talk");
                    break;
                default:
                    _options.Add("Talk");
                    break;
            }

            _options.Add("Close");
            Show();
        }

        private void ExecuteSelectedOption()
        {
            if (_currentNPC == null || _selectedOption < 0 || _selectedOption >= _options.Count) return;

            var option = _options[_selectedOption];
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            switch (_currentNPC.Type)
            {
                case GameData.NPCTypes.QuestGiver:
                    if (option == "View Quests")
                    {
                        foreach (var questId in _currentNPC.AvailableQuests ?? new List<string>())
                        {
                            GameData.QuestManager.Instance.AcceptQuest(questId);
                        }
                        ShowNotification("Quest accepted!");
                    }
                    break;

                case GameData.NPCTypes.Vendor:
                    if (option == "Buy Items" || option == "Sell Items")
                    {
                        var game = FallenEmpire.Client.Core.Game.Instance;
                        var merchantScreen = game?.MerchantScreen;
                        if (merchantScreen != null && _currentNPC != null)
                        {
                            merchantScreen.ShowWithNPC(_currentNPC);
                            Hide();
                        }
                        else
                        {
                            ShowNotification("Merchant screen not available.");
                        }
                    }
                    break;

                case GameData.NPCTypes.Trainer:
                    if (option == "Train Skills")
                    {
                        ShowNotification("Skill training not yet implemented.");
                    }
                    else if (option == "Train Attributes")
                    {
                        ShowNotification("Attribute training not yet implemented.");
                    }
                    break;

                case GameData.NPCTypes.Smith:
                    if (option == "Repair Equipment")
                    {
                        ShowNotification("Repairing equipment...");
                    }
                    break;

                case GameData.NPCTypes.Enchanter:
                    if (option == "Enchant Weapon")
                    {
                        ShowNotification("Enchanting weapon...");
                    }
                    break;
            }

            if (option == "Close")
            {
                Hide();
                _currentNPC = null;
            }
        }

        private string _notification = "";
        private float _notificationTimer;

        private void ShowNotification(string message)
        {
            _notification = message;
            _notificationTimer = 3f;
        }

        public void Update(float deltaTime)
        {
            if (_notificationTimer > 0)
            {
                _notificationTimer -= deltaTime;
            }
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 245));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, 4), new Color(180, 150, 100));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 4,
                (int)_size.X, 4), new Color(180, 150, 100));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                4, (int)_size.Y), new Color(180, 150, 100));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 4, (int)_position.Y,
                4, (int)_size.Y), new Color(180, 150, 100));

            if (_currentNPC != null)
            {
                sb.DrawStringSafe(_titleFont, _currentNPC.Name, new Vector2(_position.X + 20, _position.Y + 15), Color.Gold);

                var typeColor = _currentNPC.Type switch
                {
                    GameData.NPCTypes.Vendor => Color.Cyan,
                    GameData.NPCTypes.QuestGiver => Color.Yellow,
                    GameData.NPCTypes.Smith => Color.Orange,
                    GameData.NPCTypes.Enchanter => Color.Magenta,
                    GameData.NPCTypes.Trainer => Color.Lime,
                    GameData.NPCTypes.Banker => Color.Gold,
                    _ => Color.Gray
                };
                sb.DrawStringSafe(_bodyFont, $"[{_currentNPC.Type.Replace("_", " ")}]", 
                    new Vector2(_position.X + 20, _position.Y + 45), typeColor);

                sb.DrawStringSafe(_bodyFont, _currentNPC.Dialog, 
                    new Vector2(_position.X + 20, _position.Y + 75), Color.LightGray);

                var optionY = _position.Y + 120;
                for (int i = 0; i < _options.Count; i++)
                {
                    var isSelected = i == _selectedOption;
                    var color = isSelected ? Color.Yellow : Color.Gray;
                    var prefix = isSelected ? "> " : "  ";
                    sb.DrawStringSafe(_bodyFont, $"{prefix}{_options[i]}", 
                        new Vector2(_position.X + 20, optionY), color);
                    optionY += 25;
                }

                sb.DrawStringSafe(_bodyFont, "Press N near an NPC to interact", 
                    new Vector2(_position.X + 20, _position.Y + _size.Y - 30), Color.DarkGray);
            }

            if (_notificationTimer > 0)
            {
                var notifAlpha = (byte)(Math.Min(1f, _notificationTimer) * 255);
                var notifColor = new Color((byte)255, (byte)255, (byte)200, notifAlpha);
                var notifX = (int)(_position.X + _size.X / 2 - _bodyFont!.MeasureString(_notification).X / 2);
                sb.DrawStringSafe(_bodyFont!, _notification, new Vector2(notifX, _position.Y - 30), notifColor);
            }
        }
    }
}