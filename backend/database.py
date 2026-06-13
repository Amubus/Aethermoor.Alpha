"""
Aethermoor - Database Setup

MySQL database configuration with connection pooling
for production multiplayer game server.
Handles connection management, session lifecycle, and migrations.
"""

import os
import json
import logging
from datetime import datetime
from contextlib import contextmanager

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool

from config import get_config

logger = logging.getLogger(__name__)

# Base class for all models - every model inherits from this
Base = declarative_base()


class DatabaseManager:
    """
    Manages MySQL database connections, session lifecycle, and migrations.

    Why MySQL:
    - True concurrent reads/writes without database-level locking
    - Connection pooling for handling many simultaneous players
    - ACID compliant with InnoDB
    - Better stability and crash recovery than SQLite
    """

    def __init__(self, app=None):
        self.engine = None
        self.SessionFactory = None
        if app is not None:
            self.init_app(app)

    def init_app(self, app):
        """Initialize database with Flask app configuration."""
        config = app.config.get("SQLALCHEMY_DATABASE_URI")
        engine_options = app.config.get("SQLALCHEMY_ENGINE_OPTIONS", {})

        # For in-memory testing, use StaticPool to maintain connection
        if config == "sqlite:///:memory:":
            self.engine = create_engine(
                config,
                connect_args={"check_same_thread": False},
                poolclass=StaticPool,
            )
        else:
            # MySQL connection - no SQLite-specific settings needed
            self.engine = create_engine(
                config,
                **engine_options,
            )

        self.SessionFactory = sessionmaker(bind=self.engine, autocommit=False, autoflush=False)
        logger.info("MySQL engine configured with connection pooling")

        self.SessionFactory = sessionmaker(bind=self.engine, autocommit=False, autoflush=False)

    def create_all(self):
        """Create all database tables from model definitions."""
        Base.metadata.create_all(bind=self.engine)
        logger.info("All database tables created successfully")

    def drop_all(self):
        """Drop all database tables (use with caution)."""
        Base.metadata.drop_all(bind=self.engine)
        logger.warning("All database tables dropped")

    def get_session(self):
        """
        Get a new database session.
        The caller is responsible for closing the session.
        For automatic cleanup, use the session_context manager.
        """
        return self.SessionFactory()

    @contextmanager
    def session_context(self):
        """
        Context manager for database sessions.
        Automatically commits on success, rolls back on error, and closes.

        Usage:
            with db.session_context() as session:
                user = User(username="test")
                session.add(user)
                # Automatically committed when block exits
        """
        session = self.SessionFactory()
        try:
            yield session
            session.commit()
        except Exception as e:
            session.rollback()
            logger.error(f"Database session error: {e}")
            raise
        finally:
            session.close()

    def run_migrations(self):
        """
        Run database migrations.
        In a production app, you'd use Alembic for this.
        For simplicity, we handle migrations manually here.
        """
        logger.info("Running database migrations...")
        with self.session_context() as session:
            # Check if migrations table exists
            try:
                session.execute(text(
                    "CREATE TABLE IF NOT EXISTS _migrations ("
                    "id INT PRIMARY KEY AUTO_INCREMENT, "
                    "migration_name VARCHAR(255) NOT NULL, "
                    "applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
                ))
            except Exception as e:
                logger.error(f"Failed to create migrations table: {e}")
                return

            # Get applied migrations
            result = session.execute(text("SELECT migration_name FROM _migrations"))
            applied = {row[0] for row in result.fetchall()}

            # Define all migrations in order
            migrations = self._get_migrations()

            for migration_name, migration_fn in migrations:
                if migration_name not in applied:
                    logger.info(f"Applying migration: {migration_name}")
                    try:
                        migration_fn(session)
                        session.execute(
                            text("INSERT INTO _migrations (migration_name) VALUES (:name)"),
                            {"name": migration_name},
                        )
                        session.flush()
                        logger.info(f"Migration applied: {migration_name}")
                    except Exception as e:
                        logger.error(f"Migration failed: {migration_name} - {e}")
                        session.rollback()
                        raise

            logger.info("All migrations completed")

    def _get_migrations(self):
        """
        Returns list of (migration_name, migration_function) tuples.
        Each migration function receives a session and can modify the schema.
        Add new migrations here in order.
        """
        return [
            ("001_initial_schema", self._migration_001_initial),
            ("002_add_user_settings", self._migration_002_user_settings),
            # Add future migrations here
        ]

    def _migration_001_initial(self, session):
        """Initial schema creation - all tables are created by Base.metadata.create_all()."""
        pass

    def _migration_002_user_settings(self, session):
        """Add user_settings table for persistent client settings."""
        # This table is created by the model definition
        # Migration exists to track that this change was applied
        pass


# Global database instance
db = DatabaseManager()


def init_db(app):
    """Initialize the database with the Flask app."""
    db.init_app(app)
    db.create_all()
    db.run_migrations()
    return db
