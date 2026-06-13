using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using FallenEmpire.Game.Database;
using AntiCheatService = FallenEmpire.Server.Game.AntiCheatService;

namespace FallenEmpire.Game.Network;

public class GameServer : IHostedService
{
    private PacketRouter _router;
    private AntiCheatService _antiCheat;
    private ServerMetrics _metrics;
    private int _serverId;
    private int _port;
    private bool _isRunning;
    private HttpServer? _httpServer;
    private readonly GameWorld _world;
    private readonly PlayerRepository _playerRepo;
    private readonly ConcurrentDictionary<int, GameClient> _clients;
    private int _nextClientId = 1;

    public int ConnectedPlayers => _metrics.ConnectedPlayers;
    public ServerStatus Status => _isRunning ? ServerStatus.Running : ServerStatus.Stopped;
    public int CurrentTickRate => _metrics.CurrentTickRate;

    public ConcurrentDictionary<int, GameClient> Clients => _clients;

    public GameServer(int serverId, int port)
    {
        _serverId = serverId;
        _port = port;
        _clients = new ConcurrentDictionary<int, GameClient>();
        _router = new PacketRouter();
        _antiCheat = new AntiCheatService();
        _metrics = new ServerMetrics();
        _world = new GameWorld();
        _playerRepo = new PlayerRepository(new MongoDBConnection());
    }

    public void SetWorld(GameWorld world)
    {
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        _isRunning = true;
        
        _httpServer = new HttpServer(_port);
        _httpServer.Start(async (ws, ip) => await HandleNewConnection(ws, ip));
        
        _ = Task.Run(() => GameLoop(), cancellationToken);
        
        Console.WriteLine($"Game server {_serverId} started on port {_port}");
        
        return Task.CompletedTask;
    }

    private async Task HandleNewConnection(WebSocket socket, string ipAddress)
    {
        var clientId = Interlocked.Increment(ref _nextClientId);
        var client = new GameClient(clientId, socket) { IPAddress = ipAddress };
        _clients[clientId] = client;
        Console.WriteLine($"[Server] Client {clientId} connected from {ipAddress}");
        
        _ = Task.Run(() => ReceiveLoop(client), CancellationToken.None);
    }

    private async Task ReceiveLoop(GameClient client)
    {
        var buffer = new byte[8192];
        try
        {
            while (client.Socket.State == WebSocketState.Open && _isRunning)
            {
                var result = await client.Socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                if (result.MessageType == WebSocketMessageType.Close)
                    break;
                if (result.MessageType == WebSocketMessageType.Binary && result.Count >= 6)
                {
                    var data = new byte[result.Count];
                    Array.Copy(buffer, data, result.Count);
                    ProcessReceivedData(client, data);
                }
            }
        }
        catch { }
        RemoveClient(client.PlayerId);
    }

    private void ProcessReceivedData(GameClient client, byte[] data)
    {
        var type = (PacketType)BitConverter.ToInt16(data, 0);
        var len = BitConverter.ToInt32(data, 2);
        if (len < 0 || len > 1_000_000 || data.Length < 6 + len) return;
        var payload = new byte[len];
        Array.Copy(data, 6, payload, 0, len);
        var packet = new Packet(type, payload);
        _router.RoutePacket(client, packet, _world, this);
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        _isRunning = false;
        foreach (var client in _clients.Values)
            client.Disconnect();
        _httpServer?.Stop();
        Console.WriteLine($"Game server {_serverId} stopped");
        return Task.CompletedTask;
    }

    private async Task GameLoop()
    {
        const int targetTicksPerSecond = 20;
        int msPerTick = 1000 / targetTicksPerSecond;
        
        while (_isRunning)
        {
            var startTime = DateTime.Now;
            try
            {
                Update(msPerTick);
                _metrics.RecordTick();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Game loop error: {ex.Message}");
            }
            var elapsed = (int)(DateTime.Now - startTime).TotalMilliseconds;
            await Task.Delay(Math.Max(1, msPerTick - elapsed));
        }
    }

    private void Update(int deltaTime)
    {
        _world.Update(deltaTime);
        foreach (var client in _clients.Values)
            client.Update(deltaTime);
        _metrics.Update();
    }

    public void Broadcast(Packet packet, int? excludePlayerId = null)
    {
        var data = packet.Serialize();
        foreach (var client in _clients.Values)
            if (excludePlayerId == null || client.PlayerId != excludePlayerId)
                client.Send(data);
    }

    public void SendTo(int playerId, Packet packet)
    {
        if (_clients.TryGetValue(playerId, out var client))
            client.Send(packet.Serialize());
    }

    public void RemoveClient(int playerId)
    {
        if (_clients.TryRemove(playerId, out var client))
        {
            _world.RemovePlayer(playerId);
            client.Disconnect();
        }
    }

    public bool ValidateMovement(Network.Player player, Vector2 newPosition)
    {
        return _antiCheat.ValidateMovement(player.Id, new System.Numerics.Vector3(newPosition.X, newPosition.Y, 0), 
            new System.Numerics.Vector3(player.Position.X, player.Position.Y, 0), 0.033f);
    }
}

public class GameClient
{
    public int PlayerId { get; }
    public WebSocket Socket { get; }
    public Network.Player? Player { get; set; }
    public DateTime LastPing { get; set; }
    public bool IsAuthenticated { get; set; }
    public string IPAddress { get; set; } = "";
    private readonly Queue<byte[]> _sendQueue;

    public GameClient(int playerId, WebSocket socket)
    {
        PlayerId = playerId;
        Socket = socket;
        _sendQueue = new Queue<byte[]>();
    }

    public void Send(byte[] data)
    {
        lock (_sendQueue) { _sendQueue.Enqueue(data); }
    }

    public void Update(int deltaTime)
    {
        while (_sendQueue.Count > 0)
        {
            byte[]? data = null;
            lock (_sendQueue) { if (_sendQueue.Count > 0) data = _sendQueue.Dequeue(); }
            if (data != null && Socket.State == WebSocketState.Open)
                _ = Socket.SendAsync(new ArraySegment<byte>(data), WebSocketMessageType.Binary, true, CancellationToken.None);
        }
    }

    public void Disconnect()
    {
        try { Socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Disconnecting", CancellationToken.None).Wait(); }
        catch { }
    }
}

public class PacketRouter
{
    private readonly Dictionary<PacketType, Action<GameClient, Packet, GameWorld, GameServer>> _handlers;

    public PacketRouter()
    {
        _handlers = new Dictionary<PacketType, Action<GameClient, Packet, GameWorld, GameServer>>();
        RegisterHandlers();
    }

    private void RegisterHandlers()
    {
        _handlers[PacketType.Login] = HandleLogin;
        _handlers[PacketType.Logout] = HandleLogout;
        _handlers[PacketType.Move] = HandleMove;
        _handlers[PacketType.Attack] = HandleAttack;
        _handlers[PacketType.UseSkill] = HandleUseSkill;
        _handlers[PacketType.Chat] = HandleChat;
        _handlers[PacketType.EnterZone] = HandleEnterZone;
        _handlers[PacketType.PickupItem] = HandlePickupItem;
        _handlers[PacketType.Ping] = HandlePing;
    }

    public void RoutePacket(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        if (_handlers.TryGetValue(packet.Type, out var handler))
            handler(client, packet, world, server);
    }

    private void HandleLogin(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        if (packet.Payload.Length < 4) return;
        var playerId = BitConverter.ToInt32(packet.Payload, 0);
        client.IsAuthenticated = true;
        var player = new Network.Player { Id = playerId, Position = new Vector2(500, 500), CurrentHP = 100, MaxHP = 100, Name = $"Player{playerId}" };
        client.Player = player;
        world.AddPlayer(playerId, player.Name, "verdant_grove");
        server.SendTo(client.PlayerId, new Packet(PacketType.LoginSuccess, BitConverter.GetBytes(playerId)));
    }

    private void HandleLogout(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        client.IsAuthenticated = false;
        world.RemovePlayer(client.PlayerId);
    }

    private void HandleMove(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        if (packet.Payload.Length < 8) return;
        var x = BitConverter.ToSingle(packet.Payload, 0);
        var y = BitConverter.ToSingle(packet.Payload, 4);
        world.MovePlayer(client.PlayerId, new Vector2(x, y), Environment.TickCount / 1000f);
    }

    private void HandleAttack(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        if (packet.Payload.Length < 12) return;
        var targetId = Encoding.UTF8.GetString(packet.Payload, 0, 8).Trim('\0');
        var damage = BitConverter.ToSingle(packet.Payload, 8);
        world.DealDamageToEntity(targetId, damage, client.PlayerId);
        server.Broadcast(new Packet(PacketType.Damage, packet.Payload), client.PlayerId);
    }

    private void HandleUseSkill(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        Console.WriteLine($"Player {client.PlayerId} used skill");
    }

    private void HandleChat(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        var message = Encoding.UTF8.GetString(packet.Payload);
        Console.WriteLine($"[Chat] {client.PlayerId}: {message}");
        server.Broadcast(new Packet(PacketType.ChatMessage, packet.Payload), client.PlayerId);
    }

    private void HandleEnterZone(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        var zoneId = Encoding.UTF8.GetString(packet.Payload);
        world.TransitionPlayerZone(client.PlayerId, zoneId, 500, 500);
        var response = Encoding.UTF8.GetBytes($"{{\"zoneId\":\"{zoneId}\"}}");
        server.SendTo(client.PlayerId, new Packet(PacketType.ZoneChange, response));
    }

    private void HandlePickupItem(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        Console.WriteLine($"Player {client.PlayerId} picked up item");
    }

    private void HandlePing(GameClient client, Packet packet, GameWorld world, GameServer server)
    {
        server.SendTo(client.PlayerId, new Packet(PacketType.Pong, Array.Empty<byte>()));
    }
}

public class ServerMetrics
{
    public int ConnectedPlayers { get; private set; }
    public int CurrentTickRate { get; private set; }
    public int PacketsPerSecond { get; private set; }
    public long MemoryUsage { get; private set; }
    public float CPUUsage { get; private set; }
    private int _tickCount;
    private DateTime _lastUpdate;

    public void RecordTick() => _tickCount++;

    public void Update()
    {
        var now = DateTime.Now;
        if ((now - _lastUpdate).TotalSeconds >= 1)
        {
            CurrentTickRate = _tickCount;
            _tickCount = 0;
            _lastUpdate = now;
            MemoryUsage = GC.GetTotalMemory(false);
        }
    }
}

public enum ServerStatus { Stopped, Starting, Running, Stopping, Error }

public enum PacketType
{
    Login = 1000, Logout = 1001, Move = 1002, Attack = 1003, UseSkill = 1004,
    Chat = 1014, PickupItem = 1020, EnterZone = 1021, Ping = 1022,
    LoginSuccess = 2000, PlayerSpawn = 2003, EntitySpawn = 2005, Damage = 2008,
    ChatMessage = 2019, ZoneChange = 2024, Error = 2025, Pong = 2026
}

public class Packet
{
    public PacketType Type { get; }
    public byte[] Payload { get; }

    public Packet(PacketType type, byte[] payload) { Type = type; Payload = payload; }

    public byte[] Serialize()
    {
        var header = new byte[6];
        BitConverter.GetBytes((short)Type).CopyTo(header, 0);
        BitConverter.GetBytes(Payload.Length).CopyTo(header, 2);
        var result = new byte[6 + Payload.Length];
        header.CopyTo(result, 0);
        Payload.CopyTo(result, 6);
        return result;
    }
}

public class Vector2
{
    public float X { get; set; }
    public float Y { get; set; }
    public Vector2() { }
    public Vector2(float x, float y) { X = x; Y = y; }
    public static Vector2 operator +(Vector2 a, Vector2 b) => new(a.X + b.X, a.Y + b.Y);
    public static Vector2 operator -(Vector2 a, Vector2 b) => new(a.X - b.X, a.Y - b.Y);
    public static Vector2 operator *(Vector2 a, float s) => new(a.X * s, a.Y * s);
}

public class Player
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public Vector2 Position { get; set; } = new(0, 0);
    public float CurrentHP { get; set; } = 100;
    public float MaxHP { get; set; } = 100;
    public float Mana { get; set; } = 50;
    public float MaxMana { get; set; } = 50;
    public int Level { get; set; } = 1;
    public int Experience { get; set; }
    public void Update(float dt) { if (CurrentHP < MaxHP) CurrentHP = Math.Min(MaxHP, CurrentHP + dt * 2); if (Mana < MaxMana) Mana = Math.Min(MaxMana, Mana + dt * 3); }
}

public class GameWorld
{
    private readonly Dictionary<int, Network.Player> _players = new();
    private readonly List<WorldEntity> _entities = new();
    private readonly Dictionary<string, Zone> _zones = new();
    private int _nextEntityId = 1;
    private readonly Random _random = new();

    public GameWorld()
    {
        _zones["verdant_grove"] = new Zone { Id = "verdant_grove", Name = "Verdant Grove", LevelRange = "1-5", Spawns = new List<string> { "cave_rat", "venom_spider" }, MaxEntityCount = 20 };
        _zones["sunlit_plains"] = new Zone { Id = "sunlit_plains", Name = "Sunlit Plains", LevelRange = "3-7", Spawns = new List<string> { "dire_wolf", "forest_troll" }, MaxEntityCount = 25 };
        _zones["mystic_thicket"] = new Zone { Id = "mystic_thicket", Name = "Mystic Thicket", LevelRange = "5-9", Spawns = new List<string> { "venom_spider", "bone_skeleton" }, MaxEntityCount = 25 };
        _zones["ancient_ruins"] = new Zone { Id = "ancient_ruins", Name = "Ancient Ruins", LevelRange = "8-12", Spawns = new List<string> { "bone_skeleton", "lich" }, MaxEntityCount = 20, BossId = "ruins_boss" };
        _zones["crystal_caverns"] = new Zone { Id = "crystal_caverns", Name = "Crystal Caverns", LevelRange = "10-15", Spawns = new List<string> { "frost_giant", "fire_elemental" }, MaxEntityCount = 15 };
    }

    public void Update(int deltaTimeMs)
    {
        float dt = deltaTimeMs / 1000f;
        foreach (var p in _players.Values) p.Update(dt);
        foreach (var e in _entities.ToList())
        {
            e.Update(dt);
            if (e.Health <= 0)
            {
                _entities.Remove(e);
                if (e is Enemy enemy && enemy.KillerId.HasValue && _players.TryGetValue(enemy.KillerId.Value, out var killer))
                    GrantExperience(killer.Id, enemy.Experience);
            }
        }
        if (_random.NextDouble() < 0.01)
            foreach (var zone in _zones.Values.Where(z => z.CurrentEntityCount < z.MaxEntityCount))
                SpawnEnemy(zone);
    }

    private void SpawnEnemy(Zone zone)
    {
        if (zone.Spawns.Count == 0) return;
        var type = zone.Spawns[_random.Next(zone.Spawns.Count)];
        var pos = new Vector2(500 + (float)(_random.NextDouble() * 400 - 200), 500 + (float)(_random.NextDouble() * 400 - 200));
        var enemy = new Enemy { Name = type, Health = 50, MaxHealth = 50, Damage = 10, Speed = 60, Position = pos, ZoneId = zone.Id };
        switch (type)
        {
            case "cave_rat": enemy = new Enemy { Name = "Cave Rat", Health = 20, MaxHealth = 20, Damage = 3, Speed = 80, AttackSpeed = 1.5f, DetectionRange = 150, AttackRange = 30, Experience = 5, Position = pos, ZoneId = zone.Id }; break;
            case "venom_spider": enemy = new Enemy { Name = "Venom Spider", Health = 35, MaxHealth = 35, Damage = 8, Speed = 60, AttackSpeed = 1.2f, DetectionRange = 120, AttackRange = 25, Experience = 10, Position = pos, ZoneId = zone.Id }; break;
            case "dire_wolf": enemy = new Enemy { Name = "Dire Wolf", Health = 200, MaxHealth = 200, Damage = 25, Speed = 100, AttackSpeed = 1.4f, DetectionRange = 200, AttackRange = 40, Experience = 80, Position = pos, ZoneId = zone.Id }; break;
            case "forest_troll": enemy = new Enemy { Name = "Forest Troll", Health = 150, MaxHealth = 150, Damage = 15, Speed = 40, AttackSpeed = 0.8f, DetectionRange = 100, AttackRange = 50, Experience = 50, Position = pos, ZoneId = zone.Id }; break;
            case "bone_skeleton": enemy = new Enemy { Name = "Bone Skeleton", Health = 180, MaxHealth = 180, Damage = 20, Speed = 50, AttackSpeed = 1.0f, DetectionRange = 130, AttackRange = 35, Experience = 40, Position = pos, ZoneId = zone.Id }; break;
            case "lich": enemy = new Enemy { Name = "Lich", Health = 500, MaxHealth = 500, Damage = 35, Speed = 45, AttackSpeed = 0.7f, DetectionRange = 180, AttackRange = 60, Experience = 150, Position = pos, ZoneId = zone.Id }; break;
            case "frost_giant": enemy = new Enemy { Name = "Frost Giant", Health = 800, MaxHealth = 800, Damage = 45, Speed = 30, AttackSpeed = 0.5f, DetectionRange = 150, AttackRange = 70, Experience = 200, Position = pos, ZoneId = zone.Id }; break;
            case "fire_elemental": enemy = new Enemy { Name = "Fire Elemental", Health = 400, MaxHealth = 400, Damage = 40, Speed = 70, AttackSpeed = 1.0f, DetectionRange = 160, AttackRange = 45, Experience = 120, Position = pos, ZoneId = zone.Id }; break;
        }
        _entities.Add(enemy);
        zone.CurrentEntityCount++;
    }

    public void AddPlayer(int id, string name, string zoneId) => _players[id] = new Network.Player { Id = id, Name = name, Position = new Vector2(500, 500), CurrentHP = 100, MaxHP = 100 };
    public void RemovePlayer(int id) => _players.Remove(id);
    public Network.Player? GetPlayer(int id) => _players.TryGetValue(id, out var p) ? p : null;
    public void MovePlayer(int id, Vector2 pos, float ts) { if (_players.TryGetValue(id, out var p)) p.Position = pos; }
    public void DealDamageToEntity(string eid, float dmg, int attackerId) { var e = _entities.FirstOrDefault(x => x.Id == eid); if (e != null) { e.Health -= dmg; if (e is Enemy en) en.KillerId = attackerId; } }
    public void TransitionPlayerZone(int id, string zid, float x, float y) { if (_players.TryGetValue(id, out var p)) { p.Position = new Vector2(x, y); } }
    public void GrantExperience(int id, int amount) { if (_players.TryGetValue(id, out var p)) { p.Experience += amount; var xpNext = p.Level * p.Level * 100; while (p.Experience >= xpNext) { p.Experience -= xpNext; p.Level++; p.CurrentHP += 10; p.MaxHP += 10; } } }
}

public class Zone { public string Id { get; set; } = ""; public string Name { get; set; } = ""; public string LevelRange { get; set; } = ""; public List<string> Spawns { get; set; } = new(); public string BossId { get; set; } = ""; public bool SafeZone { get; set; } public int MaxEntityCount { get; set; } = 20; public int CurrentEntityCount { get; set; } }
public class WorldEntity { public string Id { get; set; } = Guid.NewGuid().ToString("N")[..8]; public string Name { get; set; } = ""; public Vector2 Position { get; set; } = new(); public float Health { get; set; } public float MaxHealth { get; set; } public float Damage { get; set; } public float Speed { get; set; } public float AttackSpeed { get; set; } public string ZoneId { get; set; } = ""; public virtual void Update(float dt) { } }
public class Enemy : WorldEntity { public float DetectionRange { get; set; } = 150; public float AttackRange { get; set; } = 40; public int Experience { get; set; } public int? TargetId { get; set; } public float AttackCooldown { get; set; } public int? KillerId { get; set; } }

