using FallenEmpire.Game.Network;
using FallenEmpire.Game.Database;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateBuilder(args);

// Add services
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Game services
builder.Services.AddSingleton<MongoDBConnection>();
builder.Services.AddSingleton<PlayerRepository>();
builder.Services.AddSingleton<WorldRepository>();
builder.Services.AddSingleton<GuildRepository>();

// Configure game server
builder.Services.AddHostedService<GameServerHost>();

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI();
app.UseRouting();
app.MapControllers();

app.Run();

public class GameServerHost : IHostedService
{
    private readonly ILogger<GameServerHost> _logger;
    private GameServer? _server;

    public GameServerHost(ILogger<GameServerHost> logger)
    {
        _logger = logger;
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        _server = new GameServer(1, 7000);
        _ = _server.StartAsync(cancellationToken);
        _logger.LogInformation("Game server started on port 7000");
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        _server?.StopAsync(cancellationToken);
        _logger.LogInformation("Game server stopped");
        return Task.CompletedTask;
    }
}