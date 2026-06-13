using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Network;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class NetworkState
    {
        public bool IsConnected => Core.Game.Instance?.NetworkManager?.IsConnected ?? false;
        public bool IsReconnecting { get; internal set; }
        public float ReconnectProgress { get; internal set; }
        public int ReconnectAttempt { get; internal set; }
        public float TimeSinceDisconnect { get; internal set; }
        public string? LastDisconnectReason { get; internal set; }
    }

    public class ReconnectionEventArgs : EventArgs
    {
        public int AttemptNumber { get; set; }
        public int MaxAttempts { get; set; }
        public float TimeElapsed { get; set; }
        public float EstimatedTimeRemaining { get; set; }
        public string Reason { get; set; } = "";
    }

    public class DisconnectReason : EventArgs
    {
        public string Reason { get; set; } = "";
        public bool CanReconnect { get; set; }
        public bool WasInCombat { get; set; }
        public bool WasInZoneTransition { get; set; }
    }

    public class RecoveryEventArgs : EventArgs
    {
        public bool Success { get; set; }
        public string Message { get; set; } = "";
        public bool WasRestoredFromSave { get; set; }
    }
}

namespace FallenEmpire.Client.GameData
{
    using Network;
    
    public class ResilienceManager
    {
        private static ResilienceManager? _instance;
        public static ResilienceManager Instance => _instance ??= new ResilienceManager();

        private bool _isReconnecting;
        private int _reconnectAttempt;
        private float _reconnectTimer;
        private float _timeSinceDisconnect;
        private float _autoSaveTimer;
        private NetworkState _state;
        
        private const int MaxReconnectAttempts = 10;
        private const float BaseReconnectDelay = 2000f;
        private const float MaxReconnectDelay = 30000f;
        private const float AutoSaveInterval = 30f;
        
        private Queue<PlayerAction> _actionQueue = new();
        private PlayerData? _cachedPlayerState;
        private string? _lastZoneBeforeDisconnect;
        private bool _wasInCombat;
        private DateTime _disconnectTime;
        
        private ResilienceManager()
        {
            _state = new NetworkState();
        }

        public NetworkState State => _state;

        public void Initialize()
        {
            var netMgr = Core.Game.Instance?.NetworkManager;
            if (netMgr != null)
            {
                netMgr.ConnectionChanged += OnConnectionChanged;
            }
            Console.WriteLine("[Resilience] Manager initialized");
        }

        private void OnConnectionChanged(object? sender, bool connected)
        {
            if (connected)
            {
                OnReconnected();
            }
            else
            {
                OnDisconnected();
            }
        }

        private void OnDisconnected()
        {
            _isReconnecting = true;
            _reconnectAttempt = 0;
            _reconnectTimer = 0;
            _timeSinceDisconnect = 0;
            _disconnectTime = DateTime.Now;
            
            CachePlayerState();
            
            var reason = new DisconnectReason
            {
                Reason = "Connection lost",
                CanReconnect = true,
                WasInCombat = _wasInCombat,
                WasInZoneTransition = _lastZoneBeforeDisconnect != null
            };
            
            _state.IsReconnecting = true;
            _state.TimeSinceDisconnect = 0;
            _state.LastDisconnectReason = "Connection lost";
            
            Console.WriteLine("[Resilience] Disconnected - beginning reconnection");
        }

        private void OnReconnected()
        {
            _isReconnecting = false;
            _reconnectAttempt = 0;
            
            RestorePlayerState();
            ReplayQueuedActions();
            
            _state.IsReconnecting = false;
            _state.LastDisconnectReason = null;
            
            Console.WriteLine("[Resilience] Reconnected - state restored");
        }

        public void Update(float deltaTime)
        {
            var netMgr = Core.Game.Instance?.NetworkManager;
            var isConnected = netMgr?.IsConnected ?? false;
            
            if (_isReconnecting && !isConnected)
            {
                _reconnectTimer += deltaTime * 1000;
                _timeSinceDisconnect += deltaTime;
                _state.TimeSinceDisconnect = _timeSinceDisconnect;
                _state.ReconnectAttempt = _reconnectAttempt;
                _state.ReconnectProgress = _reconnectAttempt / (float)MaxReconnectAttempts;
                
                var delay = CalculateBackoffDelay();
                if (_reconnectTimer >= delay)
                {
                    TryReconnect();
                }
            }
            
            _autoSaveTimer += deltaTime;
            if (_autoSaveTimer >= AutoSaveInterval)
            {
                AutoSave();
                _autoSaveTimer = 0;
            }
        }

        private float CalculateBackoffDelay()
        {
            var delay = BaseReconnectDelay * Math.Pow(1.5, _reconnectAttempt);
            return (float)Math.Min(delay, MaxReconnectDelay);
        }

        private async void TryReconnect()
        {
            if (_reconnectAttempt >= MaxReconnectAttempts)
            {
                Console.WriteLine("[Resilience] Max reconnection attempts reached");
                _isReconnecting = false;
                TriggerFullRecovery();
                return;
            }
            
            _reconnectAttempt++;
            _reconnectTimer = 0;
            
            Console.WriteLine($"[Resilience] Reconnection attempt {_reconnectAttempt}/{MaxReconnectAttempts}");
            
            try
            {
                var netMgr = Core.Game.Instance?.NetworkManager;
                if (netMgr != null)
                {
                    await netMgr.ConnectAsync("localhost", 7000);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Resilience] Reconnect failed: {ex.Message}");
            }
        }

        private void CachePlayerState()
        {
            var player = PlayerController.Instance.Player;
            if (player != null)
            {
                _cachedPlayerState = new PlayerData
                {
                    Id = player.Id,
                    Name = player.Name,
                    Level = player.Level,
                    Experience = player.Experience,
                    Health = player.Health,
                    MaxHealth = player.MaxHealth,
                    Mana = player.Mana,
                    MaxMana = player.MaxMana,
                    Position = player.Position,
                    CurrentZone = player.CurrentZone,
                    CharacterClass = player.CharacterClass,
                    Inventory = player.Inventory,
                    Equipment = player.Equipment,
                    Stats = player.Stats
                };
                
                _lastZoneBeforeDisconnect = player.CurrentZone;
                
                Console.WriteLine($"[Resilience] Player state cached - Zone: {_lastZoneBeforeDisconnect}, HP: {player.Health}/{player.MaxHealth}");
            }
            
            SaveManager.Instance.SaveCharacter(player!);
        }

        private void RestorePlayerState()
        {
            if (_cachedPlayerState != null)
            {
                var player = PlayerController.Instance.Player;
                if (player != null)
                {
                    player.Health = _cachedPlayerState.Health;
                    player.MaxHealth = _cachedPlayerState.MaxHealth;
                    player.Mana = _cachedPlayerState.Mana;
                    player.MaxMana = _cachedPlayerState.MaxMana;
                    player.Position = _cachedPlayerState.Position;
                    player.Experience = _cachedPlayerState.Experience;
                    
                    Console.WriteLine($"[Resilience] Player state restored - HP: {player.Health}/{player.MaxHealth}");
                }
                
                Console.WriteLine("[Resilience] State restored from cache");
            }
            else
            {
                TryRestoreFromSave();
            }
        }

        private void TryRestoreFromSave()
        {
            try
            {
                var saves = SaveManager.Instance.GetSavedCharacters();
                if (saves.Count > 0)
                {
                    var restored = SaveManager.Instance.LoadCharacter(saves[0]);
                    if (restored != null)
                    {
                        Console.WriteLine($"[Resilience] Restored from save: {restored.Name}");
                        Console.WriteLine("[Resilience] Restored from last save");
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Resilience] Restore from save failed: {ex.Message}");
                Console.WriteLine("[Resilience] Could not restore state");
            }
        }

        private void TriggerFullRecovery()
        {
            TryRestoreFromSave();
            
            Console.WriteLine("[Resilience] Maximum reconnection attempts exceeded");
        }

        private void ReplayQueuedActions()
        {
            var count = _actionQueue.Count;
            Console.WriteLine($"[Resilience] Replaying {count} queued actions");
            
            while (_actionQueue.Count > 0)
            {
                var action = _actionQueue.Dequeue();
                ProcessQueuedAction(action);
            }
        }

        private void ProcessQueuedAction(PlayerAction action)
        {
            switch (action.Type)
            {
                case ActionType.Move:
                    break;
                case ActionType.Attack:
                    break;
                case ActionType.CastSkill:
                    break;
                case ActionType.EquipItem:
                    break;
                case ActionType.UseItem:
                    break;
            }
        }

        public void QueueAction(PlayerAction action)
        {
            if (_actionQueue.Count < 100)
            {
                _actionQueue.Enqueue(action);
            }
        }

        public void AutoSave()
        {
            var player = PlayerController.Instance.Player;
            if (player != null)
            {
                SaveManager.Instance.SaveCharacter(player);
                Console.WriteLine($"[Resilience] Auto-saved at {DateTime.Now:HH:mm:ss}");
            }
        }

        public void SaveBeforeZoneChange()
        {
            var player = PlayerController.Instance.Player;
            if (player != null)
            {
                SaveManager.Instance.SaveCharacter(player);
                Console.WriteLine($"[Resilience] Saved before zone change to {player.CurrentZone}");
            }
        }

        public void SaveBeforeLogout()
        {
            var player = PlayerController.Instance.Player;
            if (player != null)
            {
                SaveManager.Instance.SaveCharacter(player);
                Console.WriteLine($"[Resilience] Saved before logout");
            }
        }

        public void SetCombatState(bool inCombat)
        {
            _wasInCombat = inCombat;
        }

        public PlayerData? GetCachedState() => _cachedPlayerState;
        
        public int QueuedActionCount => _actionQueue.Count;
        
        public bool IsRecovering => _isReconnecting;
    }

    public class PlayerAction
    {
        public ActionType Type { get; set; }
        public string TargetId { get; set; } = "";
        public object? Data { get; set; }
        public DateTime Timestamp { get; set; } = DateTime.Now;
    }

    public enum ActionType
    {
        Move,
        Attack,
        CastSkill,
        EquipItem,
        UnequipItem,
        UseItem,
        InteractNPC,
        AcceptQuest,
        CompleteQuest
    }
}