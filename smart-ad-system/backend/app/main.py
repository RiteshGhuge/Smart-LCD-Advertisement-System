from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import logging
from contextlib import asynccontextmanager

from app.config import settings
from app.database import init_db
from app.routes import playlist, media, playback, admin
from app.services.downloader import check_and_download_media
from app.services.cleanup import cleanup_old_media
from app.websocket import router as websocket_router

# --- Logging Configuration ---
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


async def periodic_media_download_task():
    """
    A background task that periodically triggers the media downloader.
    """
    logger.info("Starting periodic media download task.")
    while True:
        try:
            await check_and_download_media()
        except Exception as e:
            logger.error(f"Error in periodic media download task: {e}", exc_info=True)
        
        await asyncio.sleep(settings.MEDIA_CHECK_INTERVAL)

async def periodic_cleanup_task():
    """
    A background task that periodically cleans up orphaned media files.
    """
    logger.info("Starting periodic media cleanup task.")
    # Wait a bit on startup before the first cleanup
    await asyncio.sleep(600)
    while True:
        try:
            await cleanup_old_media()
        except Exception as e:
            logger.error(f"Error in periodic cleanup task: {e}", exc_info=True)
        
        # Sleep for 24 hours
        await asyncio.sleep(86400)

# --- Lifespan Events ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Actions to perform on application startup and shutdown.
    Includes a critical check for database connectivity with a retry mechanism.
    """
    logger.info("Starting up the application...")

    db_ready = False
    max_retries = 10
    retry_delay = 5  # Initial delay in seconds

    for attempt in range(max_retries):
        try:
            # This will create tables if they don't exist
            await init_db()
            logger.info("Database connection established and tables verified.")
            db_ready = True
            break
        except ConnectionError as e:
            logger.warning(
                f"Could not connect to the database (Attempt {attempt + 1}/{max_retries}). "
                f"Retrying in {retry_delay} seconds... Error: {e}"
            )
            await asyncio.sleep(retry_delay)
            retry_delay = min(retry_delay * 2, 30) # Exponential backoff with a 30s max

    if not db_ready:
        logger.critical(
            "FATAL: Could not connect to the database after multiple retries. "
            "Please check your DATABASE_URL and ensure the database server is running."
        )
        # For this audit, we will raise the final exception to halt startup.
        raise ConnectionError("Database connection failed after multiple retries.")

    # Start background tasks
    asyncio.create_task(periodic_media_download_task())
    asyncio.create_task(periodic_cleanup_task())

    logger.info("Application startup complete.")
    yield # Application runs here
    logger.info("Shutting down the application...")


# Create FastAPI app instance
app = FastAPI(
    title="Smart Ad System Backend",
    description="API for managing and serving digital signage content.",
    version="1.1.0",
    lifespan=lifespan
)

# --- Global Exception Handler ---
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception for request {request.url}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."},
    )

# --- Middleware ---
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """
    [AUDIT] Add security headers to all responses to harden the application.
    """
    response = await call_next(request)
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    # NOTE: Content-Security-Policy is restrictive. This default blocks all external resources.
    # If you need to load fonts, scripts, etc., from external domains, you must adjust this.
    response.headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'"
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CLIENT_ORIGINS_LIST,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- API Routers ---
# Public routes for the display client
app.include_router(playlist.router, prefix="/api/v1")
app.include_router(media.router, prefix="/api/v1")
app.include_router(playback.router, prefix="/api/v1")

# Admin routes for the dashboard, all protected by JWT
app.include_router(admin.router, prefix="/api/v1")

# WebSocket (optional)
app.include_router(websocket_router, prefix="/ws", tags=["WebSocket"])
