from fastapi import WebSocket
from typing import List
import logging

logger = logging.getLogger(__name__)

class ConnectionManager:
    """
    Manages active WebSocket connections for display clients.
    This class is a singleton that holds all active connections, allowing
    the application to broadcast messages to all connected displays.
    """
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        """Accepts and stores a new WebSocket connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"New display client connected. Total clients: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        """Removes a WebSocket connection from the active list."""
        self.active_connections.remove(websocket)
        logger.info(f"Display client disconnected. Total clients: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        """
        Broadcasts a JSON message to all connected display clients.
        It gracefully handles disconnections that may occur during the broadcast.
        """
        if not self.active_connections:
            logger.info("Broadcast requested, but no clients are connected.")
            return

        logger.info(f"Broadcasting message to {len(self.active_connections)} clients: {message}")
        # Create a list of tasks to send messages concurrently
        tasks = [connection.send_json(message) for connection in self.active_connections]
        
        # We don't need to await them all finishing for a broadcast, but this is one way.
        # A more complex implementation might use asyncio.gather with error handling.
        for task in tasks:
            try:
                await task
            except Exception as e:
                logger.warning(f"Failed to send message to a client: {e}")

# Create a single global instance of the ConnectionManager
manager = ConnectionManager()
