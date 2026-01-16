from datetime import timedelta
import os
import logging
from typing import List # Added List
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app import models, schemas
from app.auth import security
from app.database import get_db
from app.config import settings
from app.websocket.connection_manager import manager

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Admin"])

# ===================================================================
# Authentication
# ===================================================================

@router.post("/admin/login", response_model=schemas.Token, tags=["Auth"])
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)
):
    """Handles admin user login, returning a JWT access token."""
    result = await db.execute(
        select(models.AdminUser).where(models.AdminUser.username == form_data.username)
    )
    user = result.scalars().first()

    if not user or not security.verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = security.create_access_token(
        data={"sub": user.username}, 
        expires_delta=timedelta(minutes=settings.JWT_EXPIRY_MINUTES)
    )
    return {"access_token": access_token, "token_type": "bearer"}

# ===================================================================
# Playlist Management (Protected)
# ===================================================================

@router.post("/admin/playlists", response_model=schemas.Playlist, status_code=status.HTTP_201_CREATED)
async def create_playlist(
    playlist: schemas.PlaylistCreate, 
    db: AsyncSession = Depends(get_db),
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """Creates a new playlist. Broadcasts a refresh message on success."""
    db_playlist = models.Playlist(name=playlist.name, **playlist.dict(exclude={'items'}))
    
    if playlist.is_default:
        await db.execute(
            models.Playlist.__table__.update().where(models.Playlist.is_default == True).values(is_default=False)
        )

    db.add(db_playlist)
    await db.flush()

    for item_data in playlist.items:
        db_item = models.MediaItem(**item_data.dict(), playlist_id=db_playlist.id)
        db.add(db_item)
    
    await db.commit()
    await db.refresh(db_playlist)
    
    # After saving, notify all connected displays to refresh their content
    await manager.broadcast({"type": "REFRESH_PLAYLIST"})
    
    return db_playlist

@router.put("/admin/playlists/{playlist_id}", response_model=schemas.Playlist)
async def update_playlist(
    playlist_id: int,
    playlist_update: schemas.PlaylistCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """Updates an existing playlist. Broadcasts a refresh message on success."""
    db_playlist = await db.get(models.Playlist, playlist_id, options=[selectinload(models.Playlist.items)])
    if not db_playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")

    update_data = playlist_update.dict(exclude_unset=True, exclude={'items'})
    for key, value in update_data.items():
        setattr(db_playlist, key, value)

    # --- Start: Logic to update items more intelligently ---
    current_media_items_map = {item.id: item for item in db_playlist.items if item.id is not None}
    incoming_media_item_ids = {item_data.id for item_data in playlist_update.items if item_data.id is not None}

    # Identify items to add or update
    for item_data in playlist_update.items:
        if item_data.id in current_media_items_map:
            # Item exists, update its attributes
            db_item = current_media_items_map[item_data.id]
            update_item_data = item_data.dict(exclude_unset=True)
            for key, value in update_item_data.items():
                setattr(db_item, key, value)
        else:
            # New item, add to the playlist
            db_item = models.MediaItem(**item_data.dict(exclude={'id'}), playlist_id=db_playlist.id)
            db.add(db_item)
            
    # Remove items not present in the incoming list
    items_to_remove = [
        item for item in db_playlist.items 
        if item.id not in incoming_media_item_ids and item.id is not None
    ]
    for item in items_to_remove:
        await db.delete(item)
    
    await db.commit()
    await db.refresh(db_playlist)
    # --- End: Logic to update items more intelligently ---

    await manager.broadcast({"type": "REFRESH_PLAYLIST"})

    return db_playlist

@router.delete("/admin/playlists/{playlist_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_playlist(
    playlist_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """
    Deletes a playlist and its files, then broadcasts a refresh message.
    """
    playlist_to_delete = await db.get(models.Playlist, playlist_id, options=[selectinload(models.Playlist.items)])

    if not playlist_to_delete:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found.")

    logger.info(f"Deleting playlist '{playlist_to_delete.name}' (ID: {playlist_id}).")
    
    for item in playlist_to_delete.items:
        if item.local_path and os.path.exists(item.local_path):
            try:
                os.remove(item.local_path)
            except OSError as e:
                logger.error(f"Error deleting file {item.local_path}: {e}")

    await db.delete(playlist_to_delete)
    await db.commit()
    
    await manager.broadcast({"type": "REFRESH_PLAYLIST"})
    return

# ===================================================================
# Real-time Actions (HTTP Triggers for WS Broadcasts)
# ===================================================================

@router.post("/admin/actions/refresh", status_code=status.HTTP_202_ACCEPTED)
async def trigger_refresh_displays(
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """Triggers a `REFRESH_PLAYLIST` event to all connected display clients."""
    await manager.broadcast({"type": "REFRESH_PLAYLIST"})
    return {"message": "Refresh signal sent to all displays."}

# ===================================================================
# Media Management (Protected)
# ===================================================================

@router.post("/admin/media/upload", response_model=schemas.MediaItem)
async def upload_media_file(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """
    Uploads a media file, sanitizes its name, and adds it to the media library.
    """
    # [AUDIT] Check content type to prevent upload of malicious/unsupported files.
    if not file.content_type or (not file.content_type.startswith("video/") and not file.content_type.startswith("image/")):
        raise HTTPException(status_code=400, detail="Invalid file type. Only images and videos are allowed.")

    # [AUDIT] Sanitize filename to prevent directory traversal attacks.
    filename = security.secure_filename(file.filename)
    if not filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")

    media_type_folder = "videos" if file.content_type.startswith("video/") else "images"
    file_path = os.path.join(settings.MEDIA_PATH, media_type_folder, filename)

    if os.path.exists(file_path):
        raise HTTPException(status_code=409, detail=f"File '{filename}' already exists.")

    # [AUDIT] Enforce a maximum file size to prevent disk exhaustion.
    max_size = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    bytes_read = 0
    
    try:
        with open(file_path, "wb") as buffer:
            while chunk := await file.read(8192): # Read in 8KB chunks
                bytes_read += len(chunk)
                if bytes_read > max_size:
                    # Clean up the partially written file before raising the error.
                    buffer.close()
                    os.remove(file_path)
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"File size exceeds the limit of {settings.MAX_UPLOAD_SIZE_MB} MB."
                    )
                buffer.write(chunk)
    except IOError as e:
        logger.error(f"Failed to write file to disk: {e}")
        # Ensure partial file is removed on write error
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail="Could not write file to disk.")

    db_media_item = models.MediaItem(
        type=media_type_folder[:-1],
        local_path=file_path,
        content=filename,
        playlist_id=None
    )
    db.add(db_media_item)
    await db.commit()
    await db.refresh(db_media_item)
    
    return db_media_item

@router.get("/admin/media", response_model=List[schemas.MediaItem])
async def get_all_media_items(
    db: AsyncSession = Depends(get_db),
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """Retrieves all media items from the database."""
    result = await db.execute(select(models.MediaItem))
    return result.scalars().all()

@router.delete("/admin/media/{media_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_media_file(
    media_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.AdminUser = Depends(security.get_current_admin_user)
):
    """Deletes a media item from the library and its corresponding file."""
    media_item = await db.get(models.MediaItem, media_id)

    if not media_item:
        raise HTTPException(status_code=404, detail="Media item not found.")
    
    # 1. Delete the file from disk first.
    if media_item.local_path and os.path.exists(media_item.local_path):
        try:
            os.remove(media_item.local_path)
            logger.info(f"Deleted media file: {media_item.local_path}")
        except OSError as e:
            logger.error(f"Error deleting file {media_item.local_path}: {e}. Proceeding with DB deletion anyway.")

    # 2. Delete the database record.
    await db.delete(media_item)
    await db.commit()
    return
