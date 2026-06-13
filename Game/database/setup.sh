#!/bin/bash
# Database Setup Script for The Fallen Empire
# Run this script to initialize all databases

set -e

echo "========================================="
echo "The Fallen Empire - Database Setup"
echo "========================================="

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if databases are installed
check_mongodb() {
    if command -v mongod &> /dev/null; then
        echo -e "${GREEN}✓ MongoDB found${NC}"
        return 0
    else
        echo -e "${RED}✗ MongoDB not found${NC}"
        return 1
    fi
}

check_postgresql() {
    if command -v psql &> /dev/null; then
        echo -e "${GREEN}✓ PostgreSQL found${NC}"
        return 0
    else
        echo -e "${RED}✗ PostgreSQL not found${NC}"
        return 1
    fi
}

check_redis() {
    if command -v redis-server &> /dev/null; then
        echo -e "${GREEN}✓ Redis found${NC}"
        return 0
    else
        echo -e "${RED}✗ Redis not found${NC}"
        return 1
    fi
}

check_mysql() {
    if command -v mysql &> /dev/null; then
        echo -e "${GREEN}✓ MySQL found${NC}"
        return 0
    else
        echo -e "${YELLOW}⚠ MySQL not found (optional for forum)${NC}"
        return 1
    fi
}

# Create database functions
setup_mongodb() {
    echo -e "\n${YELLOW}Setting up MongoDB...${NC}"
    
    mongod --dbpath ./data/mongodb --fork --logpath ./logs/mongodb.log
    
    sleep 2
    
    mongosh --eval "
        db = db.getSiblingDB('fallen_empire');
        
        // Create collections
        db.createCollection('players');
        db.createCollection('characters');
        db.createCollection('guilds');
        db.createCollection('world_rooms');
        db.createCollection('quests');
        db.createCollection('auctions');
        db.createCollection('mail');
        
        // Create indexes
        db.players.createIndex({ 'accountId': 1 });
        db.characters.createIndex({ 'accountId': 1 });
        db.world_rooms.createIndex({ 'roomId': 1 });
        db.auctions.createIndex({ 'sellerId': 1 });
        
        print('MongoDB setup complete');
    "
}

setup_postgresql() {
    echo -e "\n${YELLOW}Setting up PostgreSQL...${NC}"
    
    initdb -D ./data/postgresql
    
    pg_ctl -D ./data/postgresql -l ./logs/postgresql.log start
    
    sleep 3
    
    psql -c "CREATE USER fe_admin WITH PASSWORD 'changeme' SUPERUSER;"
    psql -c "CREATE DATABASE fallen_empire OWNER fe_admin;"
    
    psql -d fallen_empire -f database/postgresql/schema.sql
    
    print('PostgreSQL setup complete')
}

setup_redis() {
    echo -e "\n${YELLOW}Setting up Redis...${NC}"
    
    redis-server --daemonize yes --port 6379 --dir ./data/redis
    
    sleep 1
    
    redis-cli CONFIG SET maxmemory 256mb
    redis-cli CONFIG SET maxmemory-policy allkeys-lru
    
    echo "Redis configured"
}

setup_mysql() {
    echo -e "\n${YELLOW}Setting up MySQL...${NC}"
    
    mysqld --initialize-insecure --datadir ./data/mysql
    
    mysqld --datadir ./data/mysql --skip-grant-tables --daemonize
    
    sleep 3
    
    mysql -e "CREATE DATABASE IF NOT EXISTS fallen_forum;"
    mysql -e "CREATE USER IF NOT EXISTS 'fe_forum'@'localhost' IDENTIFIED BY 'changeme';"
    mysql -e "GRANT ALL PRIVILEGES ON fallen_forum.* TO 'fe_forum'@'localhost';"
    mysql -e "FLUSH PRIVILEGES;"
    
    mysql fallen_forum < database/mysql/schema.sql
    
    echo "MySQL setup complete"
}

# Main setup
main() {
    echo "Checking prerequisites..."
    
    check_mongodb || echo "Please install MongoDB"
    check_postgresql || echo "Please install PostgreSQL"
    check_redis || echo "Please install Redis"
    check_mysql
    
    echo -e "\n${YELLOW}Creating data directories...${NC}"
    mkdir -p data/mongodb data/postgresql data/redis data/mysql
    mkdir -p logs
    
    if check_mongodb; then
        setup_mongodb
    fi
    
    if check_postgresql; then
        setup_postgresql
    fi
    
    if check_redis; then
        setup_redis
    fi
    
    if check_mysql; then
        setup_mysql
    fi
    
    echo -e "\n${GREEN}=========================================${NC}"
    echo -e "${GREEN}Database setup complete!${NC}"
    echo -e "${GREEN}=========================================${NC}"
    
    echo -e "\n${YELLOW}Default configuration:${NC}"
    echo "  MongoDB: localhost:27017"
    echo "  PostgreSQL: localhost:5432"
    echo "  Redis: localhost:6379"
    echo "  MySQL: localhost:3306"
    
    echo -e "\n${YELLOW}Please update configuration files with correct credentials!${NC}"
}

main "$@"