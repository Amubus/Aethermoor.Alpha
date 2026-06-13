using System;
using System.Collections.Generic;
using System.Numerics;

namespace FallenEmpire.Server.Game
{
    public class AntiCheatService
    {
        private readonly Dictionary<int, PlayerMovementData> _playerMovements = new();
        private readonly Dictionary<int, List<long>> _actionTimestamps = new();
        private const int MaxActionsPerSecond = 20;
        private const float MaxMovementSpeed = 15.0f;

        public bool ValidateMovement(int playerId, Vector3 newPosition, Vector3 oldPosition, float deltaTime)
        {
            if (!_playerMovements.ContainsKey(playerId))
            {
                _playerMovements[playerId] = new PlayerMovementData();
            }

            var movement = _playerMovements[playerId];
            var distance = Vector3.Distance(newPosition, oldPosition);
            var speed = distance / deltaTime;

            if (speed > MaxMovementSpeed * movement.SpeedMultiplier)
            {
                LogWarning($"Player {playerId} exceeded max speed: {speed}");
                return false;
            }

            movement.LastPosition = newPosition;
            return true;
        }

        public bool ValidateAction(int playerId, string actionType)
        {
            if (!_actionTimestamps.ContainsKey(playerId))
            {
                _actionTimestamps[playerId] = new List<long>();
            }

            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            var timestamps = _actionTimestamps[playerId];

            timestamps.RemoveAll(t => now - t > 1000);
            timestamps.Add(now);

            if (timestamps.Count > MaxActionsPerSecond)
            {
                LogWarning($"Player {playerId} exceeded action rate limit");
                return false;
            }

            return true;
        }

        public void RecordPlayerData(int playerId, PlayerSnapshot snapshot)
        {
        }

        private void LogWarning(string message)
        {
            Console.WriteLine($"[AntiCheat] {message}");
        }
    }

    public class PlayerMovementData
    {
        public Vector3 LastPosition { get; set; }
        public float SpeedMultiplier { get; set; } = 1.0f;
    }

    public class PlayerSnapshot
    {
        public int PlayerId { get; set; }
        public Vector3 Position { get; set; }
        public float Health { get; set; }
    }
}
