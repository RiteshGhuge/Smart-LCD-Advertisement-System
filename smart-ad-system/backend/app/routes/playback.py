from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app import models, schemas
from app.database import get_db

router = APIRouter()

@router.post("/playback/log", response_model=schemas.PlaybackLog, status_code=status.HTTP_201_CREATED)
async def log_playback(
    log_data: schemas.PlaybackLogCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Logs a playback event for a specific media item.

    The frontend calls this endpoint after a media item has finished playing.
    This allows the system to track which content is being shown and how often.
    """
    media_item_id = log_data.media_item_id

    # --- Start a transaction ---
    async with db.begin():
        # First, retrieve the media item to ensure it exists.
        media_item_result = await db.execute(
            select(models.MediaItem).where(models.MediaItem.id == media_item_id)
        )
        media_item = media_item_result.scalars().first()

        if not media_item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Media item with id {media_item_id} not found."
            )

        # Increment the play count for the media item.
        media_item.play_count += 1

        # Create a new log entry to record this specific playback event.
        db_log = models.PlaybackLog(media_item_id=media_item_id)
        db.add(db_log)
        
        # The `async with db.begin()` block will automatically commit the changes here
        # upon exiting successfully. If any exception occurs, it will automatically rollback.
        
        # We need to explicitly tell SQLAlchemy to save the log entry to the session
        # so that when the transaction commits, it gets an ID and other server-side defaults.
        await db.flush()
        await db.refresh(db_log)

    return db_log
