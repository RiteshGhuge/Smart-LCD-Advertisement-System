import asyncio
import getpass
import logging
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select

from app.models import AdminUser, Base
from app.auth.security import create_password_hash
from app.config import settings

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

# This script is a one-off tool to create the first admin user.
# It connects directly to the database using the settings from your .env file.

async def create_admin_user():
    """
    Creates an admin user in the database.
    """
    logger.info("--- Create First Admin User ---")
    
    # Prompt for username and password
    username = input("Enter username for the new admin: ")
    password = getpass.getpass("Enter password: ")
    confirm_password = getpass.getpass("Confirm password: ")

    if password != confirm_password:
        logger.error("Passwords do not match. Aborting.")
        return

    if not username or not password:
        logger.error("Username and password cannot be empty. Aborting.")
        return

    # Set up a direct database connection
    engine = create_async_engine(settings.DATABASE_URL)
    AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with AsyncSessionLocal() as session:
        # Check if user already exists
        result = await session.execute(select(AdminUser).where(AdminUser.username == username))
        if result.scalars().first():
            logger.warning(f"User '{username}' already exists. Aborting.")
            return
            
        # Create the user
        password_hash = create_password_hash(password)
        new_admin = AdminUser(username=username, password_hash=password_hash)
        
        session.add(new_admin)
        await session.commit()
        
        logger.info(f"Admin user '{username}' created successfully!")
        logger.info("You can now start the backend server and log in with these credentials.")

if __name__ == "__main__":
    # Ensure all models are loaded for table creation if needed
    async def init_models():
        engine = create_async_engine(settings.DATABASE_URL)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    # Run the main function
    asyncio.run(init_models())
    asyncio.run(create_admin_user())
