using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class ZoneTransitionManager
    {
        private static ZoneTransitionManager? _instance;
        public static ZoneTransitionManager Instance => _instance ??= new ZoneTransitionManager();

        private bool _isTransitioning;
        private float _transitionProgress;
        private float _transitionDuration = 2f;
        private string _sourceZone = "";
        private string _targetZone = "";
        private Vector2 _sourcePosition;
        private Vector2 _targetPosition;
        private List<string> _pendingActions = new();
        
        public bool IsTransitioning => _isTransitioning;
        public float Progress => _transitionProgress;
        public string SourceZone => _sourceZone;
        public string TargetZone => _targetZone;
        
        public event EventHandler<ZoneTransitionEventArgs>? TransitionStarted;
        public event EventHandler<ZoneTransitionEventArgs>? TransitionCompleted;
        public event EventHandler<ZoneTransitionEventArgs>? TransitionFailed;

        private ZoneTransitionManager() { }

        public void Initialize() { }

        public bool TryTransitionTo(string targetZoneId, PlayerData player)
        {
            var currentZone = player.CurrentZone;
            
            if (_isTransitioning)
            {
                Console.WriteLine($"[Zone] Transition already in progress");
                return false;
            }
            
            if (currentZone == targetZoneId)
            {
                Console.WriteLine($"[Zone] Already in {targetZoneId}");
                return false;
            }
            
            var zoneData = ZoneManager.Instance.GetZone(targetZoneId);
            if (zoneData == null)
            {
                Console.WriteLine($"[Zone] Unknown zone: {targetZoneId}");
                return false;
            }
            
            if (!ZoneManager.Instance.CanTravelTo(currentZone, targetZoneId))
            {
                Console.WriteLine($"[Zone] Cannot travel from {currentZone} to {targetZoneId}");
                return false;
            }
            
            ResilienceManager.Instance.SaveBeforeZoneChange();
            
            _sourceZone = currentZone;
            _targetZone = targetZoneId;
            _sourcePosition = player.Position;
            _targetPosition = zoneData.RespawnPoint;
            _transitionProgress = 0;
            _isTransitioning = true;
            
            TransitionStarted?.Invoke(this, new ZoneTransitionEventArgs
            {
                SourceZone = _sourceZone,
                TargetZone = _targetZone,
                Progress = 0
            });
            
            Console.WriteLine($"[Zone] Starting transition: {currentZone} -> {targetZoneId}");
            return true;
        }

        public void Update(float deltaTime)
        {
            if (!_isTransitioning) return;
            
            _transitionProgress += deltaTime / _transitionDuration;
            
            if (_transitionProgress >= 1.0f)
            {
                CompleteTransition();
            }
        }

        private void CompleteTransition()
        {
            var player = PlayerController.Instance.Player;
            if (player != null)
            {
                player.CurrentZone = _targetZone;
                player.Position = _targetPosition;
                
                QuestManager.Instance.UpdateExploreProgress(_targetZone);
                
                Console.WriteLine($"[Zone] Transition completed: {_targetZone}");
            }
            
            _isTransitioning = false;
            _transitionProgress = 1.0f;
            
            TransitionCompleted?.Invoke(this, new ZoneTransitionEventArgs
            {
                SourceZone = _sourceZone,
                TargetZone = _targetZone,
                Progress = 1.0f
            });
            
            ProcessPendingActions();
        }

        public void CancelTransition()
        {
            if (!_isTransitioning) return;
            
            var player = PlayerController.Instance.Player;
            if (player != null)
            {
                player.Position = _sourcePosition;
            }
            
            _isTransitioning = false;
            _transitionProgress = 0;
            
            TransitionFailed?.Invoke(this, new ZoneTransitionEventArgs
            {
                SourceZone = _sourceZone,
                TargetZone = _targetZone,
                Progress = _transitionProgress
            });
            
            Console.WriteLine($"[Zone] Transition cancelled");
        }

        public void QueueActionDuringTransition(string action)
        {
            if (_isTransitioning)
            {
                _pendingActions.Add(action);
                Console.WriteLine($"[Zone] Action queued for after transition: {action}");
            }
        }

        private void ProcessPendingActions()
        {
            var count = _pendingActions.Count;
            if (count > 0)
            {
                Console.WriteLine($"[Zone] Processing {count} pending actions");
                
                foreach (var action in _pendingActions)
                {
                    ProcessPendingAction(action);
                }
                
                _pendingActions.Clear();
            }
        }

        private void ProcessPendingAction(string action)
        {
            Console.WriteLine($"[Zone] Processing pending action: {action}");
        }

        public bool CanTransitionNow()
        {
            var player = PlayerController.Instance.Player;
            if (player == null) return false;
            
            if (player.Health <= 0) return false;
            
            if (_isTransitioning) return false;
            
            return true;
        }

        public List<string> GetAvailableDestinations()
        {
            var player = PlayerController.Instance.Player;
            if (player == null) return new List<string>();
            
            var currentZone = ZoneManager.Instance.GetZone(player.CurrentZone);
            return currentZone?.Connections ?? new List<string>();
        }
    }

    public class ZoneTransitionEventArgs : EventArgs
    {
        public string SourceZone { get; set; } = "";
        public string TargetZone { get; set; } = "";
        public float Progress { get; set; }
    }
}