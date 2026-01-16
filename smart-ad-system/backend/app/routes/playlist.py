from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import and_, or_
from datetime import datetime
import os

from app import models, schemas
from app.database import get_db
from app.config import settings

router = APIRouter()

async def get_scheduled_playlist(db: AsyncSession):
    """
    Finds the highest-priority, enabled playlist that matches the current time and day.
    """
    now = datetime.now()
    current_time = now.time()
    current_weekday = now.weekday() # Monday is 0 and Sunday is 6

    # The core query to find matching schedules.
    # It handles both normal schedules (e.g., 09:00-17:00) and overnight
    # schedules (e.g., 22:00-06:00).
    scheduled_query = (
        select(models.Playlist)
        .where(
            models.Playlist.is_enabled == True,
            models.Playlist.days_of_week.contains([current_weekday]),
            or_(
                # Case 1: Normal, same-day schedule (e.g., 09:00 to 17:00)
                and_(
                    models.Playlist.start_time <= models.Playlist.end_time,
                    models.Playlist.start_time <= current_time,
                    current_time < models.Playlist.end_time,
                ),
                # Case 2: Overnight schedule (e.g., 22:00 to 06:00)
                and_(
                    models.Playlist.start_time > models.Playlist.end_time,
                    or_(
                        current_time >= models.Playlist.start_time,
                        current_time < models.Playlist.end_time,
                    ),
                ),
            ),
        )
        .order_by(models.Playlist.priority.desc(), models.Playlist.id) # Highest priority first
        .options(selectinload(models.Playlist.items))
    )
    
    result = await db.execute(scheduled_query)
    return result.scalars().first()

async def get_default_playlist(db: AsyncSession):
    """
    Finds the designated default playlist to use as a fallback.
    """
    # First, try to find a playlist explicitly marked as 'default'.
    default_query = (
        select(models.Playlist)
        .where(models.Playlist.is_default == True)
        .options(selectinload(models.Playlist.items))
    )
    result = await db.execute(default_query)
    playlist = result.scalars().first()

    # If no explicit default, fall back to the very first playlist created.
    if not playlist:
        first_query = select(models.Playlist).order_by(models.Playlist.id).options(selectinload(models.Playlist.items))
        result = await db.execute(first_query)
        playlist = result.scalars().first()

    return playlist


@router.get("/api/v1/playlist/active", response_model=schemas.ActivePlaylistResponse, tags=["Public Display"])
async def get_active_playlist(db: AsyncSession = Depends(get_db)):
    """
    Retrieves the active playlist based on the current schedule.

    This endpoint implements the core scheduling logic:
    1. It first tries to find a playlist whose schedule matches the current time and day.
    2. If multiple schedules overlap, the one with the highest `priority` is chosen.
    3. If no scheduled playlist is found, it falls back to a designated `default` playlist.
    4. If no default is set, it returns the first playlist in the database.
    5. If there are no playlists at all, it returns a 404 error.
    """
    # 1. Try to find a scheduled playlist
    active_playlist = await get_scheduled_playlist(db)

    # 2. If no schedule matches, find the default fallback playlist
    if not active_playlist:
        active_playlist = await get_default_playlist(db)

    if not active_playlist:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active or default playlist found.",
        )
    
    # Sort items by their defined order
    sorted_items = sorted(active_playlist.items, key=lambda item: item.order if item.order is not None else 0)

    # Transform the DB model into the API response model
    response_items = []
    for item in sorted_items:
        src_url = None
        if item.local_path:
            # Normalize path separators for URL construction
            media_file_path = item.local_path.replace('\\\\', '/')
            media_type = os.path.basename(os.path.dirname(media_file_path))
            file_name = os.path.basename(media_file_path)
            src_url = f"{settings.BACKEND_URL}/api/v1/media/{media_type}/{file_name}"

        response_items.append(
            schemas.ActivePlaylistItem(
                id=item.id, type=item.type, src=src_url, 
                content=item.content, duration=item.duration
            )
        )
    
    # Create a simple version string to allow the frontend to easily check for changes.
    playlist_version = f"{active_playlist.id}-{len(sorted_items)}"

    return schemas.ActivePlaylistResponse(version=playlist_version, items=response_items)
