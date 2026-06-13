using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var jwtSecret = builder.Configuration["JWT_SECRET"] ?? "fallen-empire-secret-change-me-in-production";
var jwtIssuer = builder.Configuration["JWT_ISSUER"] ?? "FallenEmpire";
var jwtAudience = builder.Configuration["JWT_AUDIENCE"] ?? "FallenEmpireClients";

builder.Services.AddAuthentication("Bearer")
    .AddJwtBearer("Bearer", options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret))
        };
    });

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.MapGet("/health", () => Results.Ok(new { 
    status = "healthy", 
    service = "Fallen Empire All-In-One",
    timestamp = DateTime.UtcNow 
}));

app.MapGet("/", () => Results.Ok(new {
    service = "Fallen Empire Server",
    version = "1.0.0",
    endpoints = new[] { "/health", "/api/auth/register", "/api/auth/login", "/api/game/join", "/api/lobby/characters" }
}));

var port = builder.Configuration["PORT"] ?? "8080";
Console.WriteLine($"Fallen Empire Server starting on port {port}...");
app.Run($"http://0.0.0.0:{port}");

public static class ServerConfig
{
    public static string JwtSecret { get; set; } = "fallen-empire-secret-change-me-in-production";
    public static string JwtIssuer { get; set; } = "FallenEmpire";
    public static string JwtAudience { get; set; } = "FallenEmpireClients";
}

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    [HttpPost("register")]
    public IActionResult Register([FromBody] RegisterRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { error = "Username and password required" });

        var userId = Guid.NewGuid();
        var token = GenerateToken(userId, req.Username);
        return Ok(new { token, user = new { id = userId, username = req.Username } });
    }

    [HttpPost("login")]
    public IActionResult Login([FromBody] LoginRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { error = "Username and password required" });

        var userId = Guid.NewGuid();
        var token = GenerateToken(userId, req.Username);
        return Ok(new { token, user = new { id = userId, username = req.Username } });
    }

    [HttpPost("validate")]
    public IActionResult ValidateToken([FromBody] ValidateRequest req)
    {
        try
        {
            var handler = new JwtSecurityTokenHandler();
            var key = Encoding.UTF8.GetBytes(ServerConfig.JwtSecret);
            handler.ValidateToken(req.Token, new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(key),
                ValidateIssuer = true,
                ValidIssuer = ServerConfig.JwtIssuer,
                ValidateAudience = true,
                ValidAudience = ServerConfig.JwtAudience,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.Zero
            }, out _);
            return Ok(new { valid = true });
        }
        catch { return Ok(new { valid = false }); }
    }

    private static string GenerateToken(Guid userId, string username)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ServerConfig.JwtSecret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var claims = new[] { new Claim(ClaimTypes.NameIdentifier, userId.ToString()), new Claim(ClaimTypes.Name, username), new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()) };
        var token = new JwtSecurityToken(issuer: ServerConfig.JwtIssuer, audience: ServerConfig.JwtAudience, claims: claims, expires: DateTime.UtcNow.AddHours(24), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

[ApiController]
[Route("api/[controller]")]
public class GameController : ControllerBase
{
    private static readonly List<PlayerState> _players = new();
    private static int _nextPlayerId = 1;

    [HttpGet("servers")]
    public IActionResult GetServers() => Ok(new[] { new { id = 1, name = "Fallen Empire", region = "US", population = _players.Count, maxPlayers = 1000 } });

    [HttpPost("join")]
    public IActionResult JoinServer([FromBody] JoinRequest req)
    {
        var player = new PlayerState { Id = _nextPlayerId++, UserId = req.UserId, Username = req.Username, CharacterClass = req.CharacterClass ?? "Warrior", Level = 1, X = 500, Y = 500 };
        _players.Add(player);
        return Ok(new { serverId = 1, playerId = player.Id, position = new { x = player.X, y = player.Y }, zone = "verdant_grove" });
    }

    [HttpPost("leave")]
    public IActionResult LeaveServer([FromBody] LeaveRequest req)
    {
        var player = _players.FirstOrDefault(p => p.Id == req.PlayerId);
        if (player != null) _players.Remove(player);
        return Ok(new { success = true });
    }

    [HttpPost("move")]
    public IActionResult Move([FromBody] MoveRequest req)
    {
        var player = _players.FirstOrDefault(p => p.Id == req.PlayerId);
        if (player == null) return NotFound(new { error = "Player not found" });
        player.X = req.X; player.Y = req.Y;
        return Ok(new { x = player.X, y = player.Y });
    }

    [HttpGet("players")]
    public IActionResult GetPlayers() => Ok(_players.Select(p => new { id = p.Id, username = p.Username, @class = p.CharacterClass, level = p.Level }));
}

[ApiController]
[Route("api/[controller]")]
public class LobbyController : ControllerBase
{
    private static readonly List<Character> _characters = new();

    [HttpGet("characters/{userId}")]
    public IActionResult GetCharacters(string userId)
    {
        var chars = _characters.Where(c => c.UserId == userId).ToList();
        if (chars.Count == 0) return Ok(new[] { new { id = 1, name = "New Character", @class = "Warrior", level = 1 } });
        return Ok(chars);
    }

    [HttpPost("characters")]
    public IActionResult CreateCharacter([FromBody] CreateCharacterRequest req)
    {
        var character = new Character { Id = _characters.Count + 1, UserId = req.UserId, Name = req.Name, Class = req.CharacterClass, Level = 1 };
        _characters.Add(character);
        return Ok(character);
    }

    [HttpDelete("characters/{id}")]
    public IActionResult DeleteCharacter(int id)
    {
        var character = _characters.FirstOrDefault(c => c.Id == id);
        if (character != null) _characters.Remove(character);
        return Ok(new { success = true });
    }
}

public class RegisterRequest { public string Username { get; set; } = ""; public string Password { get; set; } = ""; public string Email { get; set; } = ""; }
public class LoginRequest { public string Username { get; set; } = ""; public string Password { get; set; } = ""; }
public class ValidateRequest { public string Token { get; set; } = ""; }
public class JoinRequest { public string UserId { get; set; } = ""; public string Username { get; set; } = ""; public string? CharacterClass { get; set; } }
public class LeaveRequest { public int PlayerId { get; set; } }
public class MoveRequest { public int PlayerId { get; set; } public float X { get; set; } public float Y { get; set; } }
public class CreateCharacterRequest { public string UserId { get; set; } = ""; public string Name { get; set; } = ""; public string CharacterClass { get; set; } = ""; }
public class PlayerState { public int Id { get; set; } public string UserId { get; set; } = ""; public string Username { get; set; } = ""; public string CharacterClass { get; set; } = ""; public int Level { get; set; } public float X { get; set; } public float Y { get; set; } }
public class Character { public int Id { get; set; } public string UserId { get; set; } = ""; public string Name { get; set; } = ""; public string Class { get; set; } = ""; public int Level { get; set; } }