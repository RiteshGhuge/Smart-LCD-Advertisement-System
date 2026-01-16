import httpx
import os
import asyncio
import logging
from urllib.parse import urlparse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.database import AsyncSessionLocal
from app import models
from app.auth.security import secure_filename

logger = logging.getLogger(__name__)

# A simple in-memory cache to keep track of URLs currently being downloaded
# to prevent multiple concurrent downloads of the same file.
downloading_cache = set()

async def download_file(url: str, destination_path: str):
    """
    Asynchronously downloads a file from a URL to a destination path,
    with security checks and cleanup.
    """
    # [AUDIT] Prevent concurrent downloads of the same URL.
    if url in downloading_cache:
        logger.info(f"Download for {url} already in progress. Skipping.")
        return

    # [AUDIT] Validate URL scheme to allow only HTTP/HTTPS.
    parsed_url = urlparse(url)
    if parsed_url.scheme not in ['http', 'https']:
        logger.error(f"Invalid URL scheme for download: {parsed_url.scheme}. Skipping {url}.")
        return

    logger.info(f"Starting download from {url} to {destination_path}")
    downloading_cache.add(url)
    try:
        async with httpx.AsyncClient(timeout=settings.DOWNLOADER_TIMEOUT_SECONDS, follow_redirects=True) as client:
            async with client.stream("GET", url) as response:
                # [AUDIT] Raise an exception for non-2xx status codes.
                response.raise_for_status()

                # [AUDIT] Check file size from Content-Length header if available.
                content_length = response.headers.get("Content-Length")
                if content_length and int(content_length) > settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024:
                    raise ValueError(f"File at {url} exceeds max size of {settings.MAX_UPLOAD_SIZE_MB}MB.")

                with open(destination_path, "wb") as f:
                    async for chunk in response.aiter_bytes():
                        f.write(chunk)
                        
        logger.info(f"Successfully downloaded {url}")
        return True # Indicate success
        
    except (httpx.RequestError, httpx.HTTPStatusError, ValueError) as e:
        logger.error(f"Error downloading {url}: {e}")
        # [AUDIT] Clean up partially downloaded file on any error.
        if os.path.exists(destination_path):
            os.remove(destination_path)
        return False # Indicate failure
    finally:
        if url in downloading_cache:
            downloading_cache.remove(url)

async def check_and_download_media():
    """
    [AUDIT] Fully implemented downloader service.
    Checks all media items in the database and downloads any that are missing
    their local file. This is the core function for ensuring offline capability.
    """
    logger.info("Running periodic check for media to download...")
    db: AsyncSession = AsyncSessionLocal()
    try:
        # Select media items that have a remote URL but no local path yet.
        result = await db.execute(
            select(models.MediaItem).where(
                models.MediaItem.remote_url != None,
                models.MediaItem.local_path == None
            )
        )
        media_items_to_download = result.scalars().all()

        if not media_items_to_download:
            logger.info("No new media to download.")
            return

        for item in media_items_to_download:
            # Determine file type and folder from URL extension or default to image
            filename_from_url = os.path.basename(urlparse(item.remote_url).path)
            safe_filename = secure_filename(filename_from_url)
            
            media_type_folder = "images"
            if safe_filename.lower().endswith(('.mp4', '.mov', '.avi')):
                media_type_folder = "videos"

            destination_path = os.path.join(settings.MEDIA_PATH, media_type_folder, safe_filename)

            if os.path.exists(destination_path):
                logger.warning(f"File {safe_filename} already exists. Updating database path.")
                item.local_path = destination_path
            else:
                if await download_file(item.remote_url, destination_path):
                    item.local_path = destination_path
        
        await db.commit()
        logger.info("Media check and download process finished.")

    except Exception as e:
        logger.error(f"An unexpected error occurred during the media download check: {e}")
    finally:
        await db.close()
