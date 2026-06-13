# The Fallen Empire

A 2.5D isometric action RPG built with MonoGame and .NET.

## Quick Start

1. Install .NET 10 SDK and Node.js 20+
2. Run `dotnet restore` on all server projects
3. Configure `appsettings.json` with database connections
4. Run database setup script
5. Build and run servers
6. Build client

See `BUILD.md` for detailed instructions.

## Project Structure

- **client/** - MonoGame game client
- **server/** - Server applications (Auth, Game, Lobby, Forum, Shop)
- **web/** - Admin panel and web interfaces
- **database/** - Database setup scripts
- **Data/** - Game data files (JSON)

## Features

- 14 character classes with unique skill trees
- 13 biomes with procedural generation
- 13 Elder Gods with 91 Minor Deities
- Full multiplayer support
- In-game forum and bug reporter
- Full admin panel with zone control

## Technology

- Client: MonoGame 3.9 (C#)
- Server: .NET 10 (C#)
- Web: React + Node.js
- Databases: MongoDB, PostgreSQL, Redis, MySQL

## License

MIT