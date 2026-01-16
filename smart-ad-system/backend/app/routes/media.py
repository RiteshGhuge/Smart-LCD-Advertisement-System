from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse
import os

from app.config import settings

router = APIRouter()

@router.get("/media/{media_type}/{file_name}")
async def get_media_file(media_type: str, file_name: str):
    """
    Serves a media file (image or video) from the local filesystem.

    This endpoint is called by the frontend to get the actual media content.
    The URL for this endpoint is constructed and provided by the
    `/playlist/active` endpoint.

    Args:
        media_type (str): The type of media, "videos" or "images". This corresponds
                          to the subdirectories in the media path.
        file_name (str): The name of the file to be served.

    Returns:
        FileResponse: A response object that streams the file from the disk.
    """
    # Basic validation to prevent directory traversal attacks.
    if media_type not in ["videos", "images"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid media type specified."
        )

    # Construct the full, safe path to the requested file.
    file_path = os.path.join(settings.MEDIA_PATH, media_type, file_name)

    # Security check: Ensure the constructed path is still within the intended
    # media directory. `os.path.abspath` resolves the path, and we check if
    # it starts with the absolute path of our media directory.
    safe_media_path = os.path.abspath(settings.MEDIA_PATH)
    if not os.path.abspath(file_path).startswith(safe_media_path):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="File access is not allowed."
        )

    # Check if the file actually exists on the filesystem.
    if not os.path.isfile(file_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Media file not found: {file_name}"
        )

    # Return the file as a streaming response.
    # FastAPI's FileResponse is efficient as it doesn't load the entire file
    # into memory. It streams it directly from the disk.
    return FileResponse(file_path)
