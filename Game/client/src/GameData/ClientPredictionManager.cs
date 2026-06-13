using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class ClientPredictionManager
    {
        private static ClientPredictionManager? _instance;
        public static ClientPredictionManager Instance => _instance ??= new ClientPredictionManager();

        private Dictionary<int, PredictedEntity> _predictedEntities = new();
        private Dictionary<int, List<ServerState>> _entityStates = new();
        private int _lastProcessedServerTick;
        private float _clientTime;
        private float _serverTimeOffset;
        private bool _isPausedForReconciliation;
        
        private const int MaxStatesToKeep = 60;
        private const float InterpolationDelay = 0.1f;

        private ClientPredictionManager() { }

        public void Initialize()
        {
            Console.WriteLine("[Prediction] Manager initialized");
        }

        public void RecordServerState(int entityId, Vector2 position, float rotation, int tick)
        {
            var state = new ServerState
            {
                EntityId = entityId,
                Position = position,
                Rotation = rotation,
                ServerTick = tick,
                ClientReceiveTime = _clientTime
            };

            if (!_entityStates.ContainsKey(entityId))
            {
                _entityStates[entityId] = new List<ServerState>();
            }

            _entityStates[entityId].Add(state);

            if (_entityStates[entityId].Count > MaxStatesToKeep)
            {
                _entityStates[entityId].RemoveAt(0);
            }

            if (tick > _lastProcessedServerTick)
            {
                _lastProcessedServerTick = tick;
            }

            ReconcileIfNeeded(entityId);
        }

        private void ReconcileIfNeeded(int entityId)
        {
            if (!_predictedEntities.TryGetValue(entityId, out var predicted))
                return;

            if (!_entityStates.TryGetValue(entityId, out var states) || states.Count < 2)
                return;

            var latestState = states[^1];
            var distance = Vector2.Distance(predicted.PredictedPosition, latestState.Position);

            if (distance > 50f)
            {
                Console.WriteLine($"[Prediction] Reconciliation triggered for entity {entityId}, distance: {distance}");
                
                predicted.PredictedPosition = latestState.Position;
                
                _isPausedForReconciliation = true;
            }
        }

        public void Update(float deltaTime)
        {
            _clientTime += deltaTime;
        }

        public void RecordPlayerInput(int entityId, Vector2 inputDirection)
        {
            var player = PlayerController.Instance?.Player;
            if (player == null) return;

            _predictedEntities[entityId] = new PredictedEntity
            {
                EntityId = entityId,
                PredictedPosition = player.Position + inputDirection * player.Stats.MovementSpeed * 0.016f,
                LastInputDirection = inputDirection
            };
        }

        public Vector2 GetPredictedPosition(int entityId)
        {
            if (_predictedEntities.TryGetValue(entityId, out var predicted))
            {
                return predicted.PredictedPosition;
            }
            return Vector2.Zero;
        }

        public Vector2 InterpolatePosition(int entityId, float interpolationTime)
        {
            if (!_entityStates.TryGetValue(entityId, out var states) || states.Count < 2)
            {
                if (_predictedEntities.TryGetValue(entityId, out var predicted))
                {
                    return predicted.PredictedPosition;
                }
                return Vector2.Zero;
            }

            var targetTime = _clientTime - InterpolationDelay;
            
            ServerState? before = null;
            ServerState? after = null;

            for (int i = 0; i < states.Count - 1; i++)
            {
                if (states[i].ClientReceiveTime <= targetTime && states[i + 1].ClientReceiveTime >= targetTime)
                {
                    before = states[i];
                    after = states[i + 1];
                    break;
                }
            }

            if (before == null || after == null)
            {
                return states[^1].Position;
            }

            var t = (targetTime - before.ClientReceiveTime) / (after.ClientReceiveTime - before.ClientReceiveTime);
            return Vector2.Lerp(before.Position, after.Position, t);
        }

        public void HandleServerCorrection(int entityId, Vector2 correctPosition, int serverTick)
        {
            if (!_predictedEntities.TryGetValue(entityId, out var predicted))
                return;

            var error = Vector2.Distance(predicted.PredictedPosition, correctPosition);
            
            if (error > 0.1f)
            {
                Console.WriteLine($"[Prediction] Correcting entity {entityId}, error: {error}");
                predicted.PredictedPosition = correctPosition;
            }
        }

        public void ClearPrediction(int entityId)
        {
            _predictedEntities.Remove(entityId);
        }

        public void ClearAllPredictions()
        {
            _predictedEntities.Clear();
            _entityStates.Clear();
            _lastProcessedServerTick = 0;
        }

        public PredictionStats GetStats()
        {
            return new PredictionStats
            {
                PredictedEntityCount = _predictedEntities.Count,
                TrackedEntityCount = _entityStates.Count,
                LastServerTick = _lastProcessedServerTick,
                ClientTime = _clientTime
            };
        }
    }

    public class PredictedEntity
    {
        public int EntityId { get; set; }
        public Vector2 PredictedPosition { get; set; }
        public Vector2 LastInputDirection { get; set; }
    }

    public class ServerState
    {
        public int EntityId { get; set; }
        public Vector2 Position { get; set; }
        public float Rotation { get; set; }
        public int ServerTick { get; set; }
        public float ClientReceiveTime { get; set; }
    }

    public class PredictionStats
    {
        public int PredictedEntityCount { get; set; }
        public int TrackedEntityCount { get; set; }
        public int LastServerTick { get; set; }
        public float ClientTime { get; set; }
    }
}