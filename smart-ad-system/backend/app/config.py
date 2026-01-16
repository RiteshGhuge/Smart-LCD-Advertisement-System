from pydantic_settings import BaseSettings
import os
from dotenv import load_dotenv
from typing import List

# Load environment variables from a .env file
load_dotenv()

class Settings(BaseSettings):
    """
    Application settings loaded from environment variables.
    Pydantic-settings automatically reads from the environment, which is populated
    by python-dotenv from the .env file.
    """
    # --- Mandatory Settings (will raise an error if not set) ---
    DATABASE_URL: str
    JWT_SECRET_KEY: str

    # --- Settings with Defaults ---
    BACKEND_URL: str = "http://localhost:8000"
    CLIENT_ORIGINS: str = "http://localhost:3000,http://localhost:3001"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRY_MINUTES: int = 60 * 24 # 1 day
    MAX_UPLOAD_SIZE_MB: int = 100 # Max file size for uploads
    DOWNLOADER_TIMEOUT_SECONDS: int = 60 # Timeout for fetching remote media
    DB_ECHO: bool = False # Whether to echo SQL statements to console

    @property
    def CLIENT_ORIGINS_LIST(self) -> List[str]:
        return [origin.strip() for origin in self.CLIENT_ORIGINS.split(',')]

    # --- Static Settings ---
    # MEDIA_PATH is relative to the current working directory from which the application is launched.
    # Ensure the launch script (e.g., start_backend.sh) sets the correct working directory.
    MEDIA_PATH: str = "media"
    MEDIA_CHECK_INTERVAL: int = 3600  # 1 hour

    class Config:
        # Pydantic-settings configuration
        env_file = ".env"
        env_file_encoding = 'utf-8'

# Instantiate settings
settings = Settings()

# --- Security Validation ---
# This check prevents the app from starting with the default, insecure secret key.
if settings.JWT_SECRET_KEY == "your_strong_random_secret_key_here":
    raise ValueError(
        "Insecure JWT_SECRET_KEY detected. You must set a new, strong "
        "secret key in your .env file. Generate one using: "
        "'openssl rand -hex 32'"
    )

# --- Create media directories if they don't exist ---
videos_path = os.path.join(settings.MEDIA_PATH, "videos")
images_path = os.path.join(settings.MEDIA_PATH, "images")

os.makedirs(videos_path, exist_ok=True)
os.makedirs(images_path, exist_ok=True)
