from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
import logging

from app.websocket.connection_manager import manager
from app.auth.security import get_current_admin_user
from app.database import get_db

logger = logging.getLogger(__name__)
router = APIRouter()

async def get_token_from_query(token: str = Query(...)):
    """Dependency to extract token from query parameters for WebSocket auth."""
    return token

@router.websocket("/display")
async def websocket_endpoint(
    websocket: WebSocket,
    db: AsyncSession = Depends(get_db)
):
    """
    Handles WebSocket connections from display clients.

    Authentication is performed via a JWT token passed as a query parameter.
    e.g., wss://your-domain.com/ws/display?token=<jwt_token>
    
    This endpoint does not use JWT, it's a public endpoint for the display.
    For a secure connection from an admin dashboard, we would use the commented out code.
    """
    # For this system, the display client is not an "admin" and does not have a token.
    # It is a trusted entity on the local network. We will accept the connection
    # without JWT authentication for the display.
    # If you wanted to secure this so only *your* displays could connect, you might
    # use a pre-shared API key instead of a user-based JWT.
    
    # --- Example of what JWT Auth would look like ---
    # token = websocket.query_params.get("token")
    # if not token:
    #     await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
    #     return
    # try:
    #     user = await get_current_admin_user(token=token, db=db)
    #     if not user:
    #         raise Exception("Invalid user")
    #     await manager.connect(websocket)
    # except Exception:
    #     await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
    #     return
    
    await manager.connect(websocket)
    
    try:
        while True:
            # The server will listen for messages, but the primary purpose is broadcasting.
            # A client might send a "PING" message to keep the connection alive.
            data = await websocket.receive_text()
            if data == "PING":
                await websocket.send_text("PONG")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"An error occurred in the WebSocket connection: {e}", exc_info=True)
        manager.disconnect(websocket)
