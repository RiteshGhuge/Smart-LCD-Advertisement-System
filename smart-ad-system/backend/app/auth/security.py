from datetime import datetime, timedelta
from typing import Optional
import re

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.config import settings
from app.database import get_db
from app import models

# --- Password Hashing Setup ---
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# --- OAuth2 Scheme Setup ---
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/admin/login")

# --- Filename Security ---
_filename_ascii_strip_re = re.compile(r"[^A-Za-z0-9_.-]")

def secure_filename(filename: str) -> str:
    """
    Sanitizes a filename to prevent directory traversal and other attacks.
    - Replaces path separators and spaces with underscores.
    - Removes any characters that are not ASCII letters, numbers, underscore, dot, or hyphen.
    - Ensures the resulting filename is not empty.
    """
    if not filename:
        return ""
    
    # Replace any path separators with an underscore
    filename = filename.replace("/", "_").replace("\\", "_")
    # Replace spaces with underscores
    filename = filename.replace(" ", "_")
    # Remove characters that are not alphanumeric, underscore, dot, or hyphen
    filename = _filename_ascii_strip_re.sub("", filename)
    # Remove leading/trailing dots or underscores that might have resulted from sanitization
    filename = filename.strip("._")
    
    # Ensure filename is not empty after stripping, if so, return a default
    if not filename:
        return "untitled_file" # Providing a default safe filename
    
    return filename

# --- Password Hashing Functions ---

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain-text password against a hashed one."""
    return pwd_context.verify(plain_password, hashed_password)

def create_password_hash(password: str) -> str:
    """Creates a bcrypt hash of a password."""
    return pwd_context.hash(password)

# --- JWT Creation and Decoding ---

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Creates a new JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.JWT_EXPIRY_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(
        to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM
    )
    return encoded_jwt

# --- Dependency to get Current User ---

async def get_current_admin_user(
    token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)
) -> models.AdminUser:
    """
    Dependency to decode JWT and retrieve the current admin user.
    This will protect all admin-only endpoints.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(
            token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    result = await db.execute(select(models.AdminUser).where(models.AdminUser.username == username))
    user = result.scalars().first()
    
    if user is None:
        raise credentials_exception
        
    return user
