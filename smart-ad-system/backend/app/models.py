from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    ForeignKey,
    DateTime,
    Boolean,
    func
)
from sqlalchemy.orm import relationship
from app.database import Base

class AdminUser(Base):
    """
    ORM Model for an Administrator user.
    These are the users who can log in to the admin dashboard.
    """
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    ForeignKey,
    DateTime,
    Boolean,
    func,
    Time
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import relationship
from app.database import Base

class AdminUser(Base):
    """
    ORM Model for an Administrator user.
    """
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Playlist(Base):
    """
    ORM Model for a Playlist, now with scheduling capabilities.
    """
    __tablename__ = "playlists"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # --- Scheduling Fields ---
    # `is_active` is deprecated in favor of this scheduling logic, but kept for now.
    is_active = Column(Boolean, default=False, nullable=False) 
    
    start_time = Column(Time(timezone=True), nullable=True)
    end_time = Column(Time(timezone=True), nullable=True)
    
    # List of integers representing days of the week, e.g., [0, 1, 2] for Mon, Tue, Wed
    days_of_week = Column(ARRAY(Integer), nullable=True)
    
    # Higher priority playlists are chosen over lower priority ones if schedules overlap.
    priority = Column(Integer, default=0, nullable=False)
    
    # A flag to easily enable or disable a schedule without deleting it.
    is_enabled = Column(Boolean, default=True, nullable=False)
    
    # A fallback playlist for when no other schedule matches. Only one should be default.
    is_default = Column(Boolean, default=False, nullable=False)

    items = relationship("MediaItem", back_populates="playlist", cascade="all, delete-orphan")

class MediaItem(Base):
    """
    ORM Model for a single Media Item in a Playlist.
    This represents a video, image, or text banner.
    """
    __tablename__ = "media_items"

    id = Column(Integer, primary_key=True, index=True)
    playlist_id = Column(Integer, ForeignKey("playlists.id"), nullable=True) # Media can exist without a playlist
    
    # --- Media Properties ---
    type = Column(String, nullable=False)  # "image", "video", or "text"
    content = Column(String, nullable=True) # For text banners or as a title
    
    # --- Source and Storage ---
    # The original URL from where the media was downloaded.
    remote_url = Column(String, unique=True, nullable=True)
    # The path to the file on the local filesystem (e.g., "media/videos/file.mp4").
    local_path = Column(String, unique=True, nullable=True)
    
    # --- Playback Control ---
    # The order of this item within the playlist.
    order = Column(Integer, default=0)
    # The duration in seconds to display image or text items.
    duration = Column(Float, nullable=True)
    
    # --- Tracking ---
    play_count = Column(Integer, default=0)
    
    # The relationship back to the Playlist.
    playlist = relationship("Playlist", back_populates="items")
    # Relationship to playback logs.
    logs = relationship("PlaybackLog", back_populates="media_item")

class PlaybackLog(Base):
    """
    ORM Model for logging a playback event.
    This helps in tracking which media has been played and when.
    """
    __tablename__ = "playback_logs"

    id = Column(Integer, primary_key=True, index=True)
    media_item_id = Column(Integer, ForeignKey("media_items.id"), nullable=False)
    played_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationship back to the MediaItem.
    media_item = relationship("MediaItem", back_populates="logs")