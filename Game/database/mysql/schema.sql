-- MySQL Schema for The Fallen Empire Forum
-- Alternative database for forum (if not using PostgreSQL)

CREATE DATABASE IF NOT EXISTS fallen_forum;
USE fallen_forum;

-- Forum categories
CREATE TABLE IF NOT EXISTS forum_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_locked BOOLEAN DEFAULT FALSE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Forum threads
CREATE TABLE IF NOT EXISTS forum_threads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    user_id INT,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    view_count INT DEFAULT 0,
    is_pinned BOOLEAN DEFAULT FALSE,
    is_locked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_reply_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES forum_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Forum posts
CREATE TABLE IF NOT EXISTS forum_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    thread_id INT NOT NULL,
    user_id INT,
    content TEXT NOT NULL,
    is_edited BOOLEAN DEFAULT FALSE,
    edited_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (thread_id) REFERENCES forum_threads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User profiles (forum-specific extension)
CREATE TABLE IF NOT EXISTS user_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE NOT NULL,
    display_name VARCHAR(50),
    avatar_url VARCHAR(255),
    signature VARCHAR(255),
    forum_posts_count INT DEFAULT 0,
    reputation INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Thread subscriptions
CREATE TABLE IF NOT EXISTS thread_subscriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    thread_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notify_email BOOLEAN DEFAULT TRUE,
    UNIQUE KEY unique_subscription (user_id, thread_id),
    FOREIGN KEY (thread_id) REFERENCES forum_threads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create indexes
CREATE INDEX idx_threads_category ON forum_threads(category_id);
CREATE INDEX idx_threads_user ON forum_threads(user_id);
CREATE INDEX idx_threads_last_reply ON forum_threads(last_reply_at);
CREATE INDEX idx_posts_thread ON forum_posts(thread_id);
CREATE INDEX idx_posts_user ON forum_posts(user_id);
CREATE INDEX idx_subscriptions_user ON thread_subscriptions(user_id);

-- Insert default categories
INSERT INTO forum_categories (name, description, display_order) VALUES
    ('Announcements', 'Official news and updates', 1),
    ('General Discussion', 'Talk about the game', 2),
    ('Help & Support', 'Get help with the game', 3),
    ('Class Builds', 'Share your character builds', 4),
    ('Guild Recruitment', 'Find or recruit guild members', 5),
    ('Trading Post', 'Buy, sell, and trade items', 6),
    ('Feedback & Suggestions', 'Share your ideas', 7);
