using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Linq;
using FallenEmpire.Game.Database;

namespace FallenEmpire.Game.Network;

public class CompleteGameServer
{
    private HttpServer? _httpServer;
    private readonly int _port;
    private readonly GameWorld _world;
    private readonly PlayerRepository _playerRepo;
    private readonly CompletePacketHandler _packetHandler;
    private readonly ConcurrentDictionary<int, ConnectedClient> _clients = new();
    private int _nextClientId = 1;
    private bool _isRunning;

    public int ConnectedPlayers => _clients.Count;
    public bool IsRunning => _isRunning;

    public CompleteGameServer(int port)
    {
        _port = port;
        _world = new GameWorld();
        _playerRepo = new PlayerRepository(new MongoDBConnection());
        _packetHandler = new CompletePacketHandler(_world, this);
    }

    public async Task StartAsync()
    {
        _httpServer = new HttpServer(_port);
        _isRunning = true;

        _ = Task.Run(() => GameLoop());
        _ = Task.Run(() => CleanupLoop());

        Console.WriteLine($"[GameServer] Server started on port {_port}");
        await Task.CompletedTask;
    }

    public async Task StopAsync()
    {
        _isRunning = false;

        foreach (var client in _clients.Values.ToList())
        {
            await DisconnectClient(client.ClientId);
        }

        _httpServer?.Stop();
        Console.WriteLine($"[GameServer] Server stopped");
    }

    private async Task GameLoop()
    {
        const int ticksPerSecond = 20;
        var msPerTick = 1000 / ticksPerSecond;

        while (_isRunning)
        {
            var start = DateTime.Now;

            try
            {
                _world.Update(msPerTick);

                foreach (var client in _clients.Values)
                {
                    ProcessClient(client);
                }

                BroadcastWorldState();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GameServer] Game loop error: {ex.Message}");
            }

            var elapsed = (int)(DateTime.Now - start).TotalMilliseconds;
            var sleep = Math.Max(1, msPerTick - elapsed);
            await Task.Delay(sleep);
        }
    }

    private async Task CleanupLoop()
    {
        while (_isRunning)
        {
            await Task.Delay(5000);

            var staleClients = _clients.Values
                .Where(c => (DateTime.Now - c.LastActivity).TotalSeconds > 300)
                .ToList();

            foreach (var client in staleClients)
            {
                Console.WriteLine($"[GameServer] Removing stale client {client.ClientId}");
                await DisconnectClient(client.ClientId);
            }
        }
    }

    private void ProcessClient(ConnectedClient client)
    {
        while (client.ReceiveQueue.TryDequeue(out var message))
        {
            _packetHandler.Handle(client, message);
            client.LastActivity = DateTime.Now;
        }

        while (client.SendQueue.TryDequeue(out var data))
        {
            _ = client.WebSocket.SendAsync(data, WebSocketMessageType.Binary, true, CancellationToken.None);
        }
    }

    private void BroadcastWorldState()
    {
    }

    public async Task HandleNewConnection(WebSocket socket, string ipAddress)
    {
        var clientId = Interlocked.Increment(ref _nextClientId);
        var client = new ConnectedClient
        {
            ClientId = clientId,
            WebSocket = socket,
            IPAddress = ipAddress,
            ConnectedAt = DateTime.Now,
            LastActivity = DateTime.Now
        };

        _clients[clientId] = client;
        Console.WriteLine($"[GameServer] New connection from {ipAddress}, assigned ID {clientId}");

        _ = Task.Run(() => ReceiveLoop(client));
    }

    private async Task ReceiveLoop(ConnectedClient client)
    {
        var buffer = new byte[8192];

        try
        {
            while (client.WebSocket.State == WebSocketState.Open && _isRunning)
            {
                var result = await client.WebSocket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);

                if (result.MessageType == WebSocketMessageType.Close)
                {
                    await DisconnectClient(client.ClientId);
                    break;
                }

                if (result.MessageType == WebSocketMessageType.Binary)
                {
                    var data = new byte[result.Count];
                    Array.Copy(buffer, data, result.Count);
                    ProcessReceivedData(client, data);
                }
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[GameServer] Receive error for client {client.ClientId}: {ex.Message}");
        }

        await DisconnectClient(client.ClientId);
    }

    private void ProcessReceivedData(ConnectedClient client, byte[] data)
    {
        if (data.Length < 6) return;

        var type = (ServerPacketType)BitConverter.ToInt16(data, 0);
        var length = BitConverter.ToInt32(data, 2);

        if (length < 0 || length > 1_000_000 || data.Length < 6 + length) return;

        var payload = new byte[length];
        Array.Copy(data, 6, payload, 0, length);

        var packet = new ServerPacket(type, payload);
        client.ReceiveQueue.Enqueue(packet);
    }

    public async Task DisconnectClient(int clientId)
    {
        if (_clients.TryRemove(clientId, out var client))
        {
            _world.RemovePlayer(clientId);

            try
            {
                if (client.WebSocket.State == WebSocketState.Open)
                {
                    await client.WebSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Disconnect", CancellationToken.None);
                }
            }
            catch { }

            Console.WriteLine($"[GameServer] Client {clientId} disconnected");
        }
    }

    public void SendTo(int clientId, ServerPacket packet)
    {
        if (_clients.TryGetValue(clientId, out var client))
        {
            client.SendQueue.Enqueue(packet.Serialize());
        }
    }

    public void Broadcast(ServerPacket packet, int? excludeClientId = null)
    {
        var data = packet.Serialize();
        foreach (var client in _clients.Values)
        {
            if (excludeClientId.HasValue && client.ClientId == excludeClientId.Value) continue;
            client.SendQueue.Enqueue(data);
        }
    }

    public PlayerData? LoadCharacter(string characterId)
    {
        return _playerRepo.GetByIdAsync(characterId).GetAwaiter().GetResult();
    }

    public void SaveCharacter(PlayerData player)
    {
        player.LastPlayed = DateTime.Now;
        _playerRepo.SaveAsync(player).GetAwaiter().GetResult();
    }
}

public class ConnectedClient
{
    public int ClientId { get; set; }
    public WebSocket WebSocket { get; set; } = null!;
    public string IPAddress { get; set; } = "";
    public DateTime ConnectedAt { get; set; }
    public DateTime LastActivity { get; set; }
    public bool IsAuthenticated { get; set; }
    public string PlayerId { get; set; } = "";
    public Queue<ServerPacket> ReceiveQueue { get; set; } = new();
    public Queue<byte[]> SendQueue { get; set; } = new();
}

public class HttpServer
{
    private readonly HttpListener _listener;
    private readonly int _port;
    private CancellationTokenSource? _cts;
    private Func<WebSocket, string, Task>? _onConnect;

    public HttpServer(int port)
    {
        _port = port;
        _listener = new HttpListener();
        _listener.Prefixes.Add($"http://localhost:{port}/");
    }

    public void Start(Func<WebSocket, string, Task> onConnect)
    {
        _onConnect = onConnect;
        _cts = new CancellationTokenSource();
        _listener.Start();
        _ = AcceptLoop(_cts.Token);
        Console.WriteLine($"[HttpServer] Listening on port {_port}");
    }

    public void Stop()
    {
        _cts?.Cancel();
        _listener.Stop();
    }

    private async Task AcceptLoop(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var context = await _listener.GetContextAsync();

                if (context.Request.IsWebSocketRequest)
                {
                    var ip = context.Request.RemoteEndPoint?.Address?.ToString() ?? "unknown";
                    var wsContext = await context.AcceptWebSocketAsync(null);
                    _ = _onConnect?.Invoke(wsContext.WebSocket, ip);
                }
                else
                {
                    context.Response.StatusCode = 400;
                    context.Response.Close();
                }
            }
            catch (Exception ex)
            {
                if (!ct.IsCancellationRequested)
                    Console.WriteLine($"[HttpServer] Accept error: {ex.Message}");
            }
        }
    }
}

public enum ServerPacketType
{
    Handshake = 100,
    HandshakeAck,

    Login = 1000,
    Logout,
    Move,
    Attack,
    UseSkill,
    CastSpell,
    Interact,
    EquipItem,
    UseItem,
    PickupItem,
    DropItem,
    EnterZone,

    Chat = 1014,
    PartyInvite,
    PartyAccept,
    PartyDecline,
    PartyLeave,
    GuildCreate,
    GuildInvite,
    GuildLeave,
    TradeInvite,
    TradeAccept,

    QuestAccept = 2000,
    QuestAbandon,

    NpcBuy = 3000,
    NpcSell,
    NpcRepair,

    Save = 4000,
    Load,

    Ping = 5000,

    LoginSuccess = 10000,
    LoginFailed,
    PlayerUpdate,
    PlayerSpawn,
    PlayerDespawn,
    EntitySpawn,
    EntityDespawn,
    EntityUpdate,
    Damage,
    Heal,
    LevelUp,
    ExperienceGained,
    ChatMessage,
    PartyUpdate,
    GuildUpdate,
    QuestUpdate,
    QuestComplete,
    InventoryUpdate,
    EquipmentUpdate,
    ZoneChange,
    SaveSuccess,
    SaveFailed,
    Error,
    Pong
}

public class ServerPacket
{
    public ServerPacketType Type { get; }
    public byte[] Payload { get; }

    public ServerPacket(ServerPacketType type, byte[] payload)
    {
        Type = type;
        Payload = payload;
    }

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

public class CompletePacketHandler
{
    private readonly GameWorld _world;
    private readonly CompleteGameServer _server;

    public CompletePacketHandler(GameWorld world, CompleteGameServer server)
    {
        _world = world;
        _server = server;
    }

    public void Handle(ConnectedClient client, ServerPacket packet)
    {
        switch (packet.Type)
        {
            case ServerPacketType.Login:
                HandleLogin(client, packet.Payload);
                break;
            case ServerPacketType.Logout:
                HandleLogout(client);
                break;
            case ServerPacketType.Move:
                HandleMove(client, packet.Payload);
                break;
            case ServerPacketType.Attack:
                HandleAttack(client, packet.Payload);
                break;
            case ServerPacketType.UseSkill:
                HandleUseSkill(client, packet.Payload);
                break;
            case ServerPacketType.Chat:
                HandleChat(client, packet.Payload);
                break;
            case ServerPacketType.EnterZone:
                HandleEnterZone(client, packet.Payload);
                break;
            case ServerPacketType.PickupItem:
                HandlePickupItem(client, packet.Payload);
                break;
            case ServerPacketType.PartyInvite:
                HandlePartyInvite(client, packet.Payload);
                break;
            case ServerPacketType.QuestAccept:
                HandleQuestAccept(client, packet.Payload);
                break;
            case ServerPacketType.NpcBuy:
                HandleNpcBuy(client, packet.Payload);
                break;
            case ServerPacketType.NpcSell:
                HandleNpcSell(client, packet.Payload);
                break;
            case ServerPacketType.Save:
                HandleSave(client, packet.Payload);
                break;
            case ServerPacketType.Ping:
                HandlePing(client);
                break;
        }
    }

    private void HandleLogout(ConnectedClient client)
    {
        _world.RemovePlayer(client.ClientId);
        client.IsAuthenticated = false;
    }

    private void HandleMove(ConnectedClient client, byte[] payload)
    {
        if (payload.Length >= 8)
        {
            var x = BitConverter.ToSingle(payload, 0);
            var y = BitConverter.ToSingle(payload, 4);
            _world.MovePlayer(client.ClientId, new Vector2(x, y), Environment.TickCount / 1000f);
        }
    }

    private void HandleAttack(ConnectedClient client, byte[] payload)
    {
        if (payload.Length >= 12)
        {
            var targetId = Encoding.UTF8.GetString(payload, 0, 8).Trim('\0');
            var damage = BitConverter.ToSingle(payload, 8);
            _world.DealDamageToEntity(targetId, damage, client.ClientId);

            var broadcast = new ServerPacket(ServerPacketType.Damage, payload);
            _server.Broadcast(broadcast, client.ClientId);
        }
    }

    private void HandleUseSkill(ConnectedClient client, byte[] payload)
    {
        var skillName = Encoding.UTF8.GetString(payload);
        Console.WriteLine($"[Server] Player {client.ClientId} used skill: {skillName}");
    }

    private void HandleChat(ConnectedClient client, byte[] payload)
    {
        var json = Encoding.UTF8.GetString(payload);
        Console.WriteLine($"[Server] Chat from {client.ClientId}: {json}");

        _server.Broadcast(new ServerPacket(ServerPacketType.ChatMessage, payload), client.ClientId);
    }

    private void HandleEnterZone(ConnectedClient client, byte[] payload)
    {
        var zoneId = Encoding.UTF8.GetString(payload);
        _world.TransitionPlayerZone(client.ClientId, zoneId, 500, 500);

        var response = Encoding.UTF8.GetBytes($"{{\"zoneId\":\"{zoneId}\"}}");
        _server.SendTo(client.ClientId, new ServerPacket(ServerPacketType.ZoneChange, response));
    }

    private void HandlePickupItem(ConnectedClient client, byte[] payload)
    {
        var itemId = Encoding.UTF8.GetString(payload);
        Console.WriteLine($"[Server] Player {client.ClientId} picked up {itemId}");
    }

    private void HandlePartyInvite(ConnectedClient client, byte[] payload)
    {
        var targetId = BitConverter.ToInt32(payload, 0);
        _server.SendTo(targetId, new ServerPacket(ServerPacketType.PartyInvite, 
            Encoding.UTF8.GetBytes($"{{\"fromId\":{client.ClientId}}}")));
    }

    private void HandleQuestAccept(ConnectedClient client, byte[] payload)
    {
        var questId = Encoding.UTF8.GetString(payload);
        Console.WriteLine($"[Server] Player {client.ClientId} accepted quest: {questId}");
    }

    private void HandleNpcBuy(ConnectedClient client, byte[] payload)
    {
        Console.WriteLine($"[Server] Player {client.ClientId} bought item");
    }

    private void HandleNpcSell(ConnectedClient client, byte[] payload)
    {
        Console.WriteLine($"[Server] Player {client.ClientId} sold item");
    }

    private void HandleSave(ConnectedClient client, byte[] payload)
    {
        var player = _world.GetPlayer(client.ClientId);
        if (player != null)
        {
            var data = SerializePlayer(player);
            _server.SendTo(client.ClientId, new ServerPacket(ServerPacketType.SaveSuccess, 
                Encoding.UTF8.GetBytes(data)));
        }
    }

    private void HandleLogin(ConnectedClient client, byte[] payload)
    {
        var data = Encoding.UTF8.GetString(payload);
        var parts = data.Split('\0');
        var username = parts.Length > 0 ? parts[0] : "Unknown";
        
        Console.WriteLine($"[Server] Login attempt for: {username}");
        
        _world.AddPlayer(client.ClientId, username, "verdant_grove");
        
        var response = $"{{\"playerId\":{client.ClientId},\"name\":\"{username}\",\"zone\":\"verdant_grove\"}}";
        _server.SendTo(client.ClientId, new ServerPacket(ServerPacketType.LoginSuccess, 
            Encoding.UTF8.GetBytes(response)));
        
        var spawnBroadcast = $"{{\"playerId\":{client.ClientId},\"name\":\"{username}\"}}";
        _server.Broadcast(new ServerPacket(ServerPacketType.PlayerSpawn, 
            Encoding.UTF8.GetBytes(spawnBroadcast)), client.ClientId);
    }

    private void HandlePing(ConnectedClient client)
    {
        _server.SendTo(client.ClientId, new ServerPacket(ServerPacketType.Pong, Array.Empty<byte>()));
    }

    private string SerializePlayer(Player player)
    {
        return $"{{\"id\":{player.Id},\"name\":\"{player.Name}\",\"level\":{player.Level}}}";
    }
}