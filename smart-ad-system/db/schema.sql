-- =================================================================
-- Smart Ad System PostgreSQL Schema
-- =================================================================
-- This SQL file defines the database structure.
-- It can be used to manually set up the database.
-- The FastAPI backend will also create these tables automatically
-- on startup if they don't exist, thanks to SQLAlchemy's `create_all`.
-- =================================================================

-- Create a custom function to automatically update `updated_at` timestamps.
-- This is a common PostgreSQL pattern.
-- CREATE OR REPLACE FUNCTION trigger_set_timestamp()
-- RETURNS TRIGGER AS $$
-- BEGIN
--   NEW.updated_at = NOW();
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql;

-- --- Admin Users Table ---
-- Stores administrator user accounts for the dashboard.
CREATE TABLE IF NOT EXISTS admin_users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username);

-- --- Playlists Table ---
-- Stores a collection of media items with scheduling rules.
CREATE TABLE IF NOT EXISTS playlists (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Scheduling Fields
    start_time TIMETZ, -- Time with timezone
    end_time TIMETZ,   -- Time with timezone
    days_of_week INTEGER[], -- Array of integers (0=Mon, 1=Tue, ..., 6=Sun)
    priority INTEGER NOT NULL DEFAULT 0,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    is_default BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_playlist_name ON playlists(name);
CREATE INDEX IF NOT EXISTS idx_playlists_scheduling ON playlists(is_enabled, is_default DESC, priority DESC);


-- --- Media Items Table ---
-- Stores individual ad items (images, videos, text).
CREATE TABLE IF NOT EXISTS media_items (
    id SERIAL PRIMARY KEY,
    playlist_id INTEGER REFERENCES playlists(id) ON DELETE SET NULL, -- Can be NULL
    
    -- "image", "video", or "text"
    type VARCHAR(50) NOT NULL, 
    
    -- For text banners or as a title
    content TEXT,
    
    -- The original URL from where the media was downloaded
    remote_url VARCHAR(2048) UNIQUE,
    
    -- The path to the file on the local filesystem (e.g., "media/videos/file.mp4")
    local_path VARCHAR(1024) UNIQUE,
    
    -- The order of this item within the playlist
    "order" INTEGER DEFAULT 0,
    
    -- The duration in seconds to display image or text items
    duration REAL, -- Using REAL for floating point numbers
    
    -- A simple counter for tracking plays
    play_count INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_item_playlist_id ON media_items(playlist_id);
CREATE INDEX IF NOT EXISTS idx_media_item_type ON media_items(type);


-- --- Playback Logs Table ---
-- Records every time a media item is played.
CREATE TABLE IF NOT EXISTS playback_logs (
    id SERIAL PRIMARY KEY,
    media_item_id INTEGER NOT NULL REFERENCES media_items(id) ON DELETE CASCADE,
    played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_playback_log_media_item_id ON playback_logs(media_item_id);
CREATE INDEX IF NOT EXISTS idx_playback_log_played_at ON playback_logs(played_at);


-- =================================================================
-- Example Data Insertion (for testing)
-- =================================================================
--
-- -- 1. Create a playlist and mark it as active
-- INSERT INTO playlists (name, is_active) VALUES ('My First Playlist', true) RETURNING id;
-- -- (Let's assume the returned ID is 1)
--
-- -- 2. Add media items to the playlist
-- INSERT INTO media_items (playlist_id, type, local_path, duration, "order")
-- VALUES (1, 'image', 'media/images/ad-image-1.jpg', 10.0, 0);
--
-- INSERT INTO media_items (playlist_id, type, local_path, "order")
-- VALUES (1, 'video', 'media/videos/ad-video-1.mp4', 1);
--
-- INSERT INTO media_items (playlist_id, type, content, duration, "order")
-- VALUES (1, 'text', '✨ Big Winter Sale! 50% Off! ✨', 8.0, 2);
--
-- =================================================================
