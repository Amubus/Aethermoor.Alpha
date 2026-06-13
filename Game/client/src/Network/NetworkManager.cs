using System;
using System.Collections.Generic;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Xna.Framework;
using GameData = FallenEmpire.Client.GameData;
using Entities = FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.Network;

public class NetworkManager : IDisposable
{
    private ClientWebSocket? _webSocket;
    private CancellationTokenSource? _cancellationTokenSource;
    private Queue<byte[]> _sendQueue;
    private Queue<Packet> _receiveQueue;
    private bool _isConnected;
    private bool _isConnecting;
    private string _serverAddress = "localhost";
    private int _serverPort = 7000;
    private int _playerId;
    private string _authToken = "";
    private float _reconnectTimer;
    private int _reconnectAttempts;
    private const int MaxReconnectAttempts = 5;
    private const float ReconnectDelay = 3000f;
    private CryptoClient _crypto;
    private float _ping;
    private DateTime _lastPingTime = DateTime.MinValue;
    private float _lastServerSyncTime;
    private const float ServerSyncInterval = 100f;

    public bool IsConnected => _isConnected;
    public int PlayerId => _playerId;
    public float Ping => _ping;
    public event EventHandler<bool>? ConnectionChanged;
    public event EventHandler<Packet>? PacketReceived;
    public event EventHandler<string>? ChatMessageReceived;
    public event EventHandler<ExperienceGainedEventArgs>? ExperienceGained;
    public event EventHandler<LevelUpEventArgs>? LeveledUp;
    public event EventHandler<HealthChangedEventArgs>? HealthChanged;
    public event EventHandler<string>? ZoneChanged;

    public NetworkManager()
    {
        _sendQueue = new Queue<byte[]>();
        _receiveQueue = new Queue<Packet>();
        _crypto = new CryptoClient();
    }

    public async Task ConnectAsync(string address, int port)
    {
        if (_isConnecting || _isConnected) return;

        _serverAddress = address;
        _serverPort = port;
        _isConnecting = true;

        try
        {
            _webSocket = new ClientWebSocket();
            _cancellationTokenSource = new CancellationTokenSource();
            
            var uri = new Uri($"ws://{address}:{port}/game");
            await _webSocket.ConnectAsync(uri, _cancellationTokenSource.Token);
            
            _isConnected = true;
            _reconnectAttempts = 0;
            ConnectionChanged?.Invoke(this, true);
            
            _ = Task.Run(ReceiveLoop);
            _ = Task.Run(SendLoop);
            
            Console.WriteLine($"[Network] Connected to {address}:{port}");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[Network] Connection failed: {ex.Message}");
            _isConnected = false;
        }
        finally
        {
            _isConnecting = false;
        }
    }

    public void Disconnect()
    {
        _isConnected = false;
        _cancellationTokenSource?.Cancel();
        _webSocket?.CloseAsync(WebSocketCloseStatus.NormalClosure, "Disconnecting", CancellationToken.None);
        ConnectionChanged?.Invoke(this, false);
    }

    private async Task ReceiveLoop()
    {
        var buffer = new byte[8192];
        
        while (_isConnected && _webSocket?.State == WebSocketState.Open)
        {
            try
            {
                if (_webSocket == null) return;
                var result = await _webSocket.ReceiveAsync(new ArraySegment<byte>(buffer), _cancellationTokenSource.Token);
                
                if (result.MessageType == WebSocketMessageType.Close)
                {
                    _isConnected = false;
                    ConnectionChanged?.Invoke(this, false);
                    break;
                }
                
                if (result.MessageType == WebSocketMessageType.Binary)
                {
                    var data = new byte[result.Count];
                    Array.Copy(buffer, data, result.Count);
                    ProcessReceivedData(data);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Network] Receive error: {ex.Message}");
            }
        }
    }

    private void ProcessReceivedData(byte[] data)
    {
        if (data.Length < 6) return;
        
        var packetType = (PacketType)BitConverter.ToInt16(data, 0);
        var payloadLength = BitConverter.ToInt32(data, 2);
        
        if (payloadLength < 0 || payloadLength > 1000000) return;
        
        if (data.Length >= 6 + payloadLength)
        {
            var payload = new byte[payloadLength];
            Array.Copy(data, 6, payload, 0, payloadLength);
            
            var packet = new Packet(packetType, payload);
            
            if (packetType == PacketType.Ping)
            {
                _ping = (float)(DateTime.Now - _lastPingTime).TotalMilliseconds;
                _lastPingTime = DateTime.Now;
                return;
            }
            
            lock (_receiveQueue)
            {
                _receiveQueue.Enqueue(packet);
            }
        }
    }

    private async Task SendLoop()
    {
        while (_isConnected && _webSocket?.State == WebSocketState.Open)
        {
            byte[]? data = null;
            
            lock (_sendQueue)
            {
                if (_sendQueue.Count > 0)
                {
                    data = _sendQueue.Dequeue();
                }
            }
            
            if (data != null)
            {
                try
                {
                    await _webSocket.SendAsync(new ArraySegment<byte>(data), WebSocketMessageType.Binary, true, _cancellationTokenSource!.Token);
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[Network] Send error: {ex.Message}");
                }
            }
            else
            {
                await Task.Delay(10);
            }
        }
    }

    public void Send(Packet packet)
    {
        if (!_isConnected) return;
        
        var data = packet.Serialize();
        
        lock (_sendQueue)
        {
            _sendQueue.Enqueue(data);
        }
    }

    public void Update(GameTime gameTime)
    {
        while (_receiveQueue.Count > 0)
        {
            Packet packet;
            lock (_receiveQueue)
            {
                if (_receiveQueue.Count == 0) break;
                packet = _receiveQueue.Dequeue();
            }
            
            HandlePacket(packet);
        }
        
        var deltaTime = (float)gameTime.ElapsedGameTime.TotalMilliseconds;
        _lastServerSyncTime += deltaTime;
        
        if (!_isConnected && _reconnectAttempts < MaxReconnectAttempts)
        {
            _reconnectTimer += deltaTime;
            if (_reconnectTimer >= ReconnectDelay)
            {
                _reconnectTimer = 0;
                _reconnectAttempts++;
                Console.WriteLine($"[Network] Reconnect attempt {_reconnectAttempts}/{MaxReconnectAttempts}");
                _ = ConnectAsync(_serverAddress, _serverPort);
            }
        }
    }

    private void HandlePacket(Packet packet)
    {
        switch (packet.Type)
        {
            case PacketType.LoginSuccess:
                if (packet.Payload.Length >= 4)
                {
                    _playerId = BitConverter.ToInt32(packet.Payload, 0);
                    Console.WriteLine($"[Network] Login successful! Player ID: {_playerId}");
                }
                break;
                
            case PacketType.LoginFailed:
                var reason = Encoding.UTF8.GetString(packet.Payload);
                Console.WriteLine($"[Network] Login failed: {reason}");
                break;
                
            case PacketType.ChatMessage:
                HandleChatMessage(packet.Payload);
                ChatMessageReceived?.Invoke(this, Encoding.UTF8.GetString(packet.Payload));
                break;
                
            case PacketType.Damage:
                HandleDamage(packet.Payload);
                break;
                
            case PacketType.Heal:
                HandleHeal(packet.Payload);
                break;
                
            case PacketType.LevelUp:
                HandleLevelUp(packet.Payload);
                break;
                
            case PacketType.ExperienceGained:
                HandleExperience(packet.Payload);
                break;
                
            case PacketType.ZoneChange:
                HandleZoneChange(packet.Payload);
                break;
                
            case PacketType.PlayerSpawn:
            case PacketType.EntitySpawn:
            case PacketType.EntityUpdate:
            case PacketType.InventoryUpdate:
            case PacketType.EquipmentUpdate:
            case PacketType.QuestUpdate:
            case PacketType.QuestComplete:
                PacketReceived?.Invoke(this, packet);
                break;
                
            case PacketType.Error:
                var errorMsg = Encoding.UTF8.GetString(packet.Payload);
                Console.WriteLine($"[Network] Server error: {errorMsg}");
                break;
                
            case PacketType.Pong:
                _ping = (float)(DateTime.Now - _lastPingTime).TotalMilliseconds;
                break;
        }
    }

    private void HandleChatMessage(byte[] payload)
    {
        try
        {
            var json = Encoding.UTF8.GetString(payload);
            Console.WriteLine($"[Chat] {json}");
        }
        catch { }
    }

    private void HandleDamage(byte[] payload)
    {
        if (payload.Length >= 12)
        {
            var targetId = Encoding.UTF8.GetString(payload, 0, 8).Trim('\0');
            var damage = BitConverter.ToSingle(payload, 8);
            HealthChanged?.Invoke(this, new HealthChangedEventArgs(targetId, -damage));
        }
    }

    private void HandleHeal(byte[] payload)
    {
        if (payload.Length >= 12)
        {
            var targetId = Encoding.UTF8.GetString(payload, 0, 8).Trim('\0');
            var amount = BitConverter.ToSingle(payload, 8);
            HealthChanged?.Invoke(this, new HealthChangedEventArgs(targetId, amount));
        }
    }

    private void HandleLevelUp(byte[] payload)
    {
        if (payload.Length >= 4)
        {
            var newLevel = BitConverter.ToInt32(payload, 0);
            LeveledUp?.Invoke(this, new LevelUpEventArgs(newLevel));
            Console.WriteLine($"[Game] Level up! Now level {newLevel}");
        }
    }

    private void HandleExperience(byte[] payload)
    {
        if (payload.Length >= 8)
        {
            var amount = BitConverter.ToInt32(payload, 0);
            var currentXP = BitConverter.ToInt32(payload, 4);
            ExperienceGained?.Invoke(this, new ExperienceGainedEventArgs(amount, currentXP));
            Console.WriteLine($"[Game] Gained {amount} XP!");
        }
    }

    private void HandleZoneChange(byte[] payload)
    {
        try
        {
            var json = Encoding.UTF8.GetString(payload);
            ZoneChanged?.Invoke(this, json);
            Console.WriteLine($"[Game] Zone changed: {json}");
        }
        catch { }
    }

    public void SendLogin(string username, string password, string token = "")
    {
        var payload = new List<byte>();
        payload.AddRange(Encoding.UTF8.GetBytes(username));
        payload.Add(0);
        payload.AddRange(Encoding.UTF8.GetBytes(password));
        if (!string.IsNullOrEmpty(token))
        {
            payload.Add(0);
            payload.AddRange(Encoding.UTF8.GetBytes(token));
        }
        
        Send(new Packet(PacketType.Login, payload.ToArray()));
    }

    public void SendMove(Vector2 position, Vector2 velocity)
    {
        var payload = new byte[16];
        BitConverter.GetBytes(position.X).CopyTo(payload, 0);
        BitConverter.GetBytes(position.Y).CopyTo(payload, 4);
        BitConverter.GetBytes(velocity.X).CopyTo(payload, 8);
        BitConverter.GetBytes(velocity.Y).CopyTo(payload, 12);
        
        Send(new Packet(PacketType.Move, payload));
    }

    public void SendMove(Vector2 position)
    {
        var payload = new byte[8];
        BitConverter.GetBytes(position.X).CopyTo(payload, 0);
        BitConverter.GetBytes(position.Y).CopyTo(payload, 4);
        
        Send(new Packet(PacketType.Move, payload));
    }

    public void SendAttack(int targetId, float damage)
    {
        var payload = new byte[12];
        BitConverter.GetBytes(targetId).CopyTo(payload, 0);
        BitConverter.GetBytes(damage).CopyTo(payload, 4);
        
        Send(new Packet(PacketType.Attack, payload));
    }

    public void SendUseSkill(int skillId, int targetId, Vector2 targetPosition)
    {
        var payload = new byte[16];
        BitConverter.GetBytes(skillId).CopyTo(payload, 0);
        BitConverter.GetBytes(targetId).CopyTo(payload, 4);
        BitConverter.GetBytes(targetPosition.X).CopyTo(payload, 8);
        BitConverter.GetBytes(targetPosition.Y).CopyTo(payload, 12);
        
        Send(new Packet(PacketType.UseSkill, payload));
    }

    public void SendChat(string message, ChatChannel channel)
    {
        var payload = new List<byte>();
        payload.AddRange(Encoding.UTF8.GetBytes(message));
        payload.Add(0);
        payload.Add((byte)channel);
        
        Send(new Packet(PacketType.Chat, payload.ToArray()));
    }

    public void SendPickupItem(string itemId)
    {
        var payload = Encoding.UTF8.GetBytes(itemId);
        Send(new Packet(PacketType.PickupItem, payload));
    }

    public void SendEnterZone(string zoneId)
    {
        var payload = Encoding.UTF8.GetBytes(zoneId);
        Send(new Packet(PacketType.EnterZone, payload));
    }

    public void SendSaveRequest(string characterData)
    {
        var payload = Encoding.UTF8.GetBytes(characterData);
        Send(new Packet(PacketType.SaveRequest, payload));
    }

    public void SendLoadRequest(string characterData)
    {
        var payload = Encoding.UTF8.GetBytes(characterData);
        Send(new Packet(PacketType.LoadRequest, payload));
    }

    public void SendPing()
    {
        _lastPingTime = DateTime.Now;
        Send(new Packet(PacketType.Ping, Array.Empty<byte>()));
    }

    public void Dispose()
    {
        Disconnect();
        _cancellationTokenSource?.Dispose();
    }
}

public class Packet
{
    public PacketType Type { get; }
    public byte[] Payload { get; }
    public DateTime Timestamp { get; }

    public Packet(PacketType type, byte[] payload)
    {
        Type = type;
        Payload = payload;
        Timestamp = DateTime.Now;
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

public class CryptoClient
{
    private byte[] _publicKey = Array.Empty<byte>();
    private byte[] _privateKey = Array.Empty<byte>();
    private byte[] _sessionKey = Array.Empty<byte>();
    private DateTime _lastKeyRotation;
    private const int KeyRotationInterval = 24 * 60 * 60 * 1000;

    public CryptoClient()
    {
        GenerateKeyPair();
    }

    private void GenerateKeyPair()
    {
        using var rsa = System.Security.Cryptography.RSA.Create(2048);
        _publicKey = rsa.ExportRSAPublicKey();
        _privateKey = rsa.ExportRSAPrivateKey();
    }

    public byte[] Encrypt(byte[] data, byte[] publicKey)
    {
        using var rsa = System.Security.Cryptography.RSA.Create();
        rsa.ImportRSAPublicKey(publicKey, out _);
        return rsa.Encrypt(data, System.Security.Cryptography.RSAEncryptionPadding.OaepSHA256);
    }

    public byte[] Decrypt(byte[] data)
    {
        using var rsa = System.Security.Cryptography.RSA.Create();
        rsa.ImportRSAPrivateKey(_privateKey, out _);
        return rsa.Decrypt(data, System.Security.Cryptography.RSAEncryptionPadding.OaepSHA256);
    }

    public void RotateKeys()
    {
        if ((DateTime.Now - _lastKeyRotation).TotalMilliseconds > KeyRotationInterval)
        {
            GenerateKeyPair();
            _lastKeyRotation = DateTime.Now;
        }
    }
}

public enum PacketType
{
    Login = 1000,
    Register = 1001,
    Move = 1002,
    Attack = 1003,
    UseSkill = 1004,
    Interact = 1005,
    TradeInvite = 1006,
    TradeAccept = 1007,
    TradeAddItem = 1008,
    TradeConfirm = 1009,
    PartyInvite = 1010,
    PartyAccept = 1011,
    GuildCreate = 1012,
    GuildInvite = 1013,
    Chat = 1014,
    Whisper = 1015,
    EquipItem = 1016,
    UnequipItem = 1017,
    UseItem = 1018,
    DropItem = 1019,
    PickupItem = 1020,
    EnterZone = 1021,
    Ping = 1022,
    SaveRequest = 1023,
    LoadRequest = 1024,
    
    LoginSuccess = 2000,
    LoginFailed = 2001,
    PlayerUpdate = 2002,
    PlayerSpawn = 2003,
    PlayerDespawn = 2004,
    EntitySpawn = 2005,
    EntityDespawn = 2006,
    EntityUpdate = 2007,
    Damage = 2008,
    Heal = 2009,
    SkillUsed = 2010,
    SkillCooldown = 2011,
    ItemPickedUp = 2012,
    ItemDropped = 2013,
    InventoryUpdate = 2014,
    EquipmentUpdate = 2015,
    QuestUpdate = 2016,
    QuestComplete = 2017,
    LevelUp = 2018,
    ChatMessage = 2019,
    WhisperReceived = 2020,
    PartyInviteReceived = 2021,
    GuildInviteReceived = 2022,
    TradeRequestReceived = 2023,
    ZoneChange = 2024,
    Error = 2025,
    Pong = 2026,
    ExperienceGained = 2027,
    StatUpdate = 2028,
    SaveResponse = 2029,
    LoadResponse = 2030
}

public enum ChatChannel
{
    Say = 0,
    Whisper = 1,
    Party = 2,
    Guild = 3,
    Trade = 4,
    Global = 5,
    System = 6
}

public class ExperienceGainedEventArgs : EventArgs
{
    public int Amount { get; }
    public int CurrentXP { get; }
    public ExperienceGainedEventArgs(int amount, int currentXP) { Amount = amount; CurrentXP = currentXP; }
}

public class LevelUpEventArgs : EventArgs
{
    public int NewLevel { get; }
    public LevelUpEventArgs(int newLevel) { NewLevel = newLevel; }
}

public class HealthChangedEventArgs : EventArgs
{
    public string TargetId { get; }
    public float Amount { get; }
    public HealthChangedEventArgs(string targetId, float amount) { TargetId = targetId; Amount = amount; }
}