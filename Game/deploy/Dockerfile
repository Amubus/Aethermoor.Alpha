# Stage 1: Build
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build

WORKDIR /src

# Copy shared project first
COPY server/shared/shared.csproj shared/
RUN dotnet restore shared/shared.csproj

# Copy and build each server
COPY server/game-server/game-server.csproj game-server/
RUN dotnet restore game-server/game-server.csproj
COPY server/game-server/ game-server/
RUN dotnet publish game-server/game-server.csproj -c Release -o /app/game-server --no-restore

# Copy auth server
COPY server/auth-server/auth-server.csproj auth-server/
RUN dotnet restore auth-server/auth-server.csproj
COPY server/auth-server/ auth-server/
RUN dotnet publish auth-server/auth-server.csproj -c Release -o /app/auth-server --no-restore

# Copy lobby server
COPY server/lobby-server/lobby-server.csproj lobby-server/
RUN dotnet restore lobby-server/lobby-server.csproj
COPY server/lobby-server/ lobby-server/
RUN dotnet publish lobby-server/lobby-server.csproj -c Release -o /app/lobby-server --no-restore

# Copy shop server
COPY server/shop-server/shop-server.csproj shop-server/
RUN dotnet restore shop-server/shop-server.csproj
COPY server/shop-server/ shop-server/
RUN dotnet publish shop-server/shop-server.csproj -c Release -o /app/shop-server --no-restore

# Copy forum server
COPY server/forum-server/forum-server.csproj forum-server/
RUN dotnet restore forum-server/forum-server.csproj
COPY server/forum-server/ forum-server/
RUN dotnet publish forum-server/forum-server.csproj -c Release -o /app/forum-server --no-restore

# Stage 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime

WORKDIR /app

# Install runtime dependencies
RUN apt-get update && apt-get install -y \
    curl \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Create directories for each server
RUN mkdir -p /app/game-server /app/auth-server /app/lobby-server /app/shop-server /app/forum-server

# Copy published outputs
COPY --from=build /app/game-server/ /app/game-server/
COPY --from=build /app/auth-server/ /app/auth-server/
COPY --from=build /app/lobby-server/ /app/lobby-server/
COPY --from=build /app/shop-server/ /app/shop-server/
COPY --from=build /app/forum-server/ /app/forum-server/

# Expose ports
EXPOSE 8080 8081 8082 8083 8084

# Default command runs all servers via supervisord
CMD ["sh", "-c", "echo 'Starting all servers...' && \
    dotnet /app/game-server/game-server.dll --urls=http://0.0.0.0:8080 & \
    dotnet /app/auth-server/auth-server.dll --urls=http://0.0.0.0:8081 & \
    dotnet /app/lobby-server/lobby-server.dll --urls=http://0.0.0.0:8082 & \
    dotnet /app/shop-server/shop-server.dll --urls=http://0.0.0.0:8083 & \
    dotnet /app/forum-server/forum-server.dll --urls=http://0.0.0.0:8084 & \
    wait"]