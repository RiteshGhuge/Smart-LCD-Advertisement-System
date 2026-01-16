import os
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select 
from app.database import AsyncSessionLocal
from app.config import settings 
from app.models import MediaItem 

async def cleanup_old_media():
    """
    A service function to clean up old or unreferenced media files.
    This function deletes files from the filesystem that are no longer
    referenced in the database.
    """
    print("Running media cleanup task...")
    
    db: AsyncSession = AsyncSessionLocal()
    try:
        all_db_paths = set()
        # Query for all local_paths that are referenced in the database
        result = await db.execute(select(MediaItem.local_path).where(MediaItem.local_path != None))
        for path in result.scalars().all():
            # Store absolute paths for robust comparison
            all_db_paths.add(os.path.abspath(path))
        
        # Define media directories based on settings
        media_base_path = settings.MEDIA_PATH
        # Construct full paths to video and image directories
        video_dir = os.path.join(media_base_path, "videos")
        image_dir = os.path.join(media_base_path, "images")
        
        media_folders = [video_dir, image_dir]

        for folder in media_folders:
            if not os.path.exists(folder):
                continue # Skip if folder does not exist

            for filename in os.listdir(folder):
                file_path = os.path.join(folder, filename)
                # Compare absolute paths
                if os.path.isfile(file_path) and os.path.abspath(file_path) not in all_db_paths:
                    print(f"Deleting unreferenced file: {file_path}")
                    try:
                        os.remove(file_path)
                    except OSError as e:
                        print(f"Error deleting file {file_path}: {e}")
        
    except Exception as e:
        print(f"An error occurred during media cleanup: {e}")
    finally:
        await db.close()

    print("Media cleanup task finished.")
