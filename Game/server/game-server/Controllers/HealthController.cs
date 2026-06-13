using Microsoft.AspNetCore.Mvc;

namespace FallenEmpire.GameServer.Controllers;

[ApiController]
[Route("")]
public class HealthController : ControllerBase
{
    [HttpGet("health")]
    public IActionResult Health()
    {
        return Ok(new { status = "healthy", service = "game-server", timestamp = DateTime.UtcNow });
    }

    [HttpGet("")]
    public IActionResult Root()
    {
        return Ok(new { 
            service = "Fallen Empire Game Server",
            version = "1.0.0",
            endpoints = new[] { "/health", "/api/players", "/api/game" }
        });
    }
}

[ApiController]
[Route("api/[controller]")]
public class PlayersController : ControllerBase
{
    [HttpGet("{id}")]
    public IActionResult GetPlayer(string id)
    {
        return Ok(new { id, name = "Player", level = 1 });
    }

    [HttpPost("{id}/position")]
    public IActionResult UpdatePosition(string id, [FromBody] PositionUpdate update)
    {
        return Ok(new { success = true });
    }
}

public class PositionUpdate
{
    public float X { get; set; }
    public float Y { get; set; }
    public float Z { get; set; }
}