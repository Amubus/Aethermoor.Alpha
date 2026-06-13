using MongoDB.Driver;
using System;
using System.Threading.Tasks;

namespace FallenEmpire.Game.Database;

public class MongoDBConnection
{
    private IMongoDatabase _database;
    private readonly string _connectionString;
    private readonly string _databaseName;

    public MongoDBConnection(string connectionString = "mongodb://localhost:27017", string databaseName = "fallen_empire")
    {
        _connectionString = connectionString;
        _databaseName = databaseName;
        Connect();
    }

    private void Connect()
    {
        var client = new MongoClient(_connectionString);
        _database = client.GetDatabase(_databaseName);
        Console.WriteLine($"Connected to MongoDB: {_databaseName}");
    }

    public IMongoCollection<T> GetCollection<T>(string collectionName)
    {
        return _database.GetCollection<T>(collectionName);
    }

    public async Task<bool> TestConnectionAsync()
    {
        try
        {
            await _database.RunCommandAsync((Command<MongoDB.Bson.BsonDocument>)"{ping:1}");
            return true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"MongoDB connection failed: {ex.Message}");
            return false;
        }
    }

    public IMongoDatabase Database => _database;
}

public class PlayerRepository
{
    private readonly MongoDBConnection _connection;

    public PlayerRepository(MongoDBConnection connection)
    {
        _connection = connection;
    }

    public async Task<PlayerData?> GetByAccountIdAsync(string accountId)
    {
        var collection = _connection.GetCollection<PlayerData>("players");
        var filter = Builders<PlayerData>.Filter.Eq(p => p.AccountId, accountId);
        return await collection.Find(filter).FirstOrDefaultAsync();
    }

    public async Task<PlayerData?> GetByIdAsync(string id)
    {
        var collection = _connection.GetCollection<PlayerData>("players");
        var filter = Builders<PlayerData>.Filter.Eq(p => p.Id, id);
        return await collection.Find(filter).FirstOrDefaultAsync();
    }

    public async Task SaveAsync(PlayerData player)
    {
        var collection = _connection.GetCollection<PlayerData>("players");
        var filter = Builders<PlayerData>.Filter.Eq(p => p.Id, player.Id);
        await collection.ReplaceOneAsync(filter, player, new ReplaceOptions { IsUpsert = true });
    }
}

public class WorldRepository
{
    private readonly MongoDBConnection _connection;

    public WorldRepository(MongoDBConnection connection)
    {
        _connection = connection;
    }

    public async Task<RoomData?> GetRoomAsync(string roomId)
    {
        var collection = _connection.GetCollection<RoomData>("world_rooms");
        var filter = Builders<RoomData>.Filter.Eq(r => r.RoomId, roomId);
        return await collection.Find(filter).FirstOrDefaultAsync();
    }

    public async Task SaveRoomAsync(RoomData room)
    {
        var collection = _connection.GetCollection<RoomData>("world_rooms");
        var filter = Builders<RoomData>.Filter.Eq(r => r.RoomId, room.RoomId);
        await collection.ReplaceOneAsync(filter, room, new ReplaceOptions { IsUpsert = true });
    }
}

public class GuildRepository
{
    private readonly MongoDBConnection _connection;

    public GuildRepository(MongoDBConnection connection)
    {
        _connection = connection;
    }

    public async Task<GuildData?> GetByIdAsync(string id)
    {
        var collection = _connection.GetCollection<GuildData>("guilds");
        var filter = Builders<GuildData>.Filter.Eq(g => g.Id, id);
        return await collection.Find(filter).FirstOrDefaultAsync();
    }

    public async Task SaveAsync(GuildData guild)
    {
        var collection = _connection.GetCollection<GuildData>("guilds");
        var filter = Builders<GuildData>.Filter.Eq(g => g.Id, guild.Id);
        await collection.ReplaceOneAsync(filter, guild, new ReplaceOptions { IsUpsert = true });
    }
}

public class PlayerData
{
    public string Id { get; set; } = "";
    public string AccountId { get; set; } = "";
    public string Name { get; set; } = "";
    public int ClassId { get; set; }
    public int Level { get; set; } = 1;
    public long CurrentXP { get; set; }
    public float PositionX { get; set; }
    public float PositionY { get; set; }
    public string CurrentRoomId { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public DateTime LastPlayed { get; set; }
}

public class RoomData
{
    public string RoomId { get; set; } = "";
    public int BiomeId { get; set; }
    public int X { get; set; }
    public int Y { get; set; }
    public bool IsVisited { get; set; }
    public DateTime LastSaved { get; set; }
}

public class GuildData
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string LeaderId { get; set; } = "";
    public List<string> MemberIds { get; set; } = new();
    public int Level { get; set; } = 1;
    public List<GuildBankTab> Bank { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}

public class GuildBankTab
{
    public string Name { get; set; } = "";
    public List<GuildBankItem> Items { get; set; } = new();
}

public class GuildBankItem
{
    public string ItemId { get; set; } = "";
    public int Quantity { get; set; }
}