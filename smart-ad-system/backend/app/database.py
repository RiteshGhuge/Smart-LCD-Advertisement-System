from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base

from app.config import settings

# --- Database Engine and Session Setup ---

# Create an asynchronous engine to connect to the PostgreSQL database.
# The URL is pulled from the application settings.
# `echo=False` prevents SQL queries from being logged to the console in production.
engine = create_async_engine(settings.DATABASE_URL, echo=False)

# Create a session maker class that will be used to create new sessions.
# - `expire_on_commit=False`: Prevents objects from being expired after a commit,
#   which is useful in an async context.
# - `class_=AsyncSession`: Specifies that we are creating asynchronous sessions.
AsyncSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# `declarative_base()` returns a base class that our ORM models will inherit from.
# This base class contains the metadata that SQLAlchemy uses to map our models
# to database tables.
Base = declarative_base()


# --- Dependency for FastAPI ---

async def get_db() -> AsyncSession:
    """
    FastAPI dependency to get a database session.
    This function is a generator that yields a new database session for each
    incoming request and ensures the session is closed afterward.
    
    This pattern ensures that database connections are managed correctly
    and are not leaked.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


# --- Database Initialization ---

async def check_db_connection():
    """Tries to create a connection to the database to check if it's available."""
    try:
        async with engine.connect() as conn:
            # The connection is successful if this block is entered.
            pass
    except Exception as e:
        # This will catch any connection errors, like OperationalError from psycopg2
        raise ConnectionError(f"Database connection failed: {e}")

async def init_db():
    """
    Initializes the database by creating all tables defined by the ORM models.
    This function connects to the database and uses the metadata from the `Base`
    class to issue `CREATE TABLE` statements for any tables that do not yet exist.
    """
    # First, verify the connection is alive.
    await check_db_connection()
    
    async with engine.begin() as conn:
        # `Base.metadata.create_all` is what creates the tables.
        # It's idempotent, meaning it won't try to recreate tables that already exist.
        await conn.run_sync(Base.metadata.create_all)
