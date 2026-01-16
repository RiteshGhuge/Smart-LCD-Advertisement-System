from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

# Pydantic models (schemas) are used for data validation, serialization,
# and documentation. They define the shape of the data that is sent to
# and from the API.

# --- Token Schema ---
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

# --- Admin User Schemas ---
class AdminUserBase(BaseModel):
    username: str

class AdminUserCreate(AdminUserBase):
    password: str

class AdminUser(AdminUserBase):
    id: int
    created_at: datetime

    class Config:
        orm_mode = True

# --- Base Schemas ---
# These schemas define the common fields for creating and reading a model.

class MediaItemBase(BaseModel):
    type: str  # "image", "video", or "text"
    content: Optional[str] = None
    remote_url: Optional[str] = None
    duration: Optional[float] = None
    order: Optional[int] = 0

class MediaItemCreate(MediaItemBase):
    # Schema for creating a new media item. Inherits all fields from Base.
    pass

class MediaItem(MediaItemBase):
    # Schema for reading a media item. This is what will be returned from the API.
    id: int
    local_path: Optional[str] = None
    play_count: int

    # This configuration class tells Pydantic to work with ORM models.
    # It allows Pydantic to read data directly from SQLAlchemy model instances.
    class Config:
        orm_mode = True

from pydantic import BaseModel, Field, validator
from typing import List, Optional
from datetime import datetime, time
from enum import Enum

# [AUDIT] Added Field and validator for stricter input validation.
# [AUDIT] Added Enum for media types.

# Pydantic models (schemas) are used for data validation, serialization,
# and documentation. They define the shape of the data that is sent to
# and from the API.

# --- Enums for Validation ---
class MediaType(str, Enum):
    IMAGE = "image"
    VIDEO = "video"
    TEXT = "text"

# --- Token Schema ---
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

# --- Admin User Schemas ---
class AdminUserBase(BaseModel):
    username: str = Field(..., max_length=100)

class AdminUserCreate(AdminUserBase):
    password: str = Field(..., min_length=8)

class AdminUser(AdminUserBase):
    id: int
    created_at: datetime

    class Config:
        orm_mode = True

# --- Media Item Schemas ---
class MediaItemBase(BaseModel):
    type: MediaType
    content: Optional[str] = Field(None, max_length=1000)
    remote_url: Optional[str] = Field(None, max_length=2048)
    duration: Optional[float] = Field(None, gt=0, le=3600, description="Duration in seconds for image/text items (0 < duration <= 3600)")
    order: Optional[int] = Field(0, ge=0)

class MediaItemCreate(MediaItemBase):
    pass

class MediaItem(MediaItemBase):
    id: int
    local_path: Optional[str] = None
    play_count: int

    class Config:
        orm_mode = True

# --- Playlist Schemas ---
class PlaylistBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    
    # Scheduling fields
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    days_of_week: Optional[List[int]] = Field([], description="List of integers (0=Mon, 6=Sun)")
    priority: Optional[int] = Field(0, ge=0)
    is_enabled: Optional[bool] = True
    is_default: Optional[bool] = False

    @validator('days_of_week', each_item=True)
    def check_day_of_week(cls, v):
        if not 0 <= v <= 6:
            raise ValueError("Days of the week must be between 0 and 6.")
        return v
    
    @validator('end_time')
    def check_time_range(cls, v, values):
        """Ensure end_time is after start_time."""
        if v is not None and values.get('start_time') is not None:
            if v <= values['start_time']:
                raise ValueError("end_time must be after start_time.")
        return v

class PlaylistCreate(PlaylistBase):
    items: List[MediaItemCreate] = []

class Playlist(PlaylistBase):
    id: int
    created_at: datetime
    items: List[MediaItem] = []

    class Config:
        orm_mode = True
        
# --- Playback Log Schemas ---

class PlaybackLogBase(BaseModel):
    media_item_id: int

class PlaybackLogCreate(PlaybackLogBase):
    pass

class PlaybackLog(PlaybackLogBase):
    id: int
    played_at: datetime

    class Config:
        orm_mode = True

# --- Custom Response Schemas ---

class ActivePlaylistItem(BaseModel):
    """
    A simplified schema representing a single item in the active playlist
    as required by the frontend player.
    """
    id: int
    type: str
    # The `src` will be the URL the frontend uses to fetch the media.
    # It points to our own backend's `/media/...` endpoint.
    src: Optional[str] = None
    content: Optional[str] = None
    duration: Optional[float] = None
    
    class Config:
        orm_mode = True

class ActivePlaylistResponse(BaseModel):
    """
    The response model for the active playlist endpoint.
    Includes a version identifier for efficient client-side caching.
    """
    version: str
    items: List[ActivePlaylistItem]
