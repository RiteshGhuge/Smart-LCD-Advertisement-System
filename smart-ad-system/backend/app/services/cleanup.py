import os
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import AsyncSessionLocal

async def cleanup_old_media():
    """
    A service function to clean up old or unreferenced media files.
    
    This function would contain the logic to decide which files on the
    filesystem are no longer needed and should be deleted to save space.
    """
    print("Running media cleanup task...")
    
    db: AsyncSession = AsyncSessionLocal()
    try:
        # --- Example Cleanup Logic (to be implemented) ---
        
        # Strategy 1: Delete files that are not referenced in the database.
        # - Scan all files in the `media/` directories.
        # - For each file, check if a `MediaItem` with that `local_path` exists.
        # - If not, delete the file.

        # Strategy 2: Delete media based on rules.
        # - e.g., "Delete media item if it has played 100 times".
        # - e.g., "Delete media item if its expiry_date has passed".
        # This would require adding an `expiry_date` field to the MediaItem model.

        # The implementation would look something like this:
        #
        # from sqlalchemy.future import select
        # from app.models import MediaItem
        #
        # all_db_paths = set()
        # result = await db.execute(select(MediaItem.local_path).where(MediaItem.local_path != None))
        # for path in result.scalars().all():
        #     all_db_paths.add(os.path.abspath(path))
        #
        # media_folders = ["backend/media/videos", "backend/media/images"]
        # for folder in media_folders:
        #     for filename in os.listdir(folder):
        #         file_path = os.path.abspath(os.path.join(folder, filename))
        #         if file_path not in all_db_paths:
        #             print(f"Deleting unreferenced file: {file_path}")
        #             os.remove(file_path)
        
        await asyncio.sleep(1) # Placeholder for async work
        
    except Exception as e:
        print(f"An error occurred during media cleanup: {e}")
    finally:
        await db.close()

    print("Media cleanup task finished.")
