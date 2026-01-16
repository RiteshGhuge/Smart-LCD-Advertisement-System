// This service manages the WebSocket connection to the backend for real-time updates.

const RECONNECT_INTERVAL = 5000; // 5 seconds
let ws = null;
let messageHandler = null;
let heartbeatIntervalId = null; // Global to store interval ID

function getWebSocketURL() {
    // Construct the WSS/WS URL based on the main HTTP API URL.
    const apiUrl = new URL(import.meta.env.VITE_API_BASE_URL || window.location.origin);
    const protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    // The endpoint path is /ws/display as defined in the backend router.
    return `${protocol}//${apiUrl.host}/ws/display`;
}

function connect() {
    const wsUrl = getWebSocketURL();
    console.log(`Attempting to connect to WebSocket at ${wsUrl}`);
    
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log("WebSocket connection established.");
        // Clear any existing heartbeat to prevent duplicates
        if (heartbeatIntervalId) {
            clearInterval(heartbeatIntervalId);
        }
        // Start a new heartbeat
        heartbeatIntervalId = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send("PING");
            } else {
                // Connection closed or not open, clear this heartbeat
                clearInterval(heartbeatIntervalId);
                heartbeatIntervalId = null;
            }
        }, 30000); // Send a PING every 30 seconds
    };

    ws.onmessage = (event) => {
        try {
            const message = JSON.parse(event.data);
            console.log("Received WebSocket message:", message);
            if (messageHandler) {
                messageHandler(message);
            }
        } catch (error) {
            console.error("Failed to parse WebSocket message:", error);
        }
    };

    ws.onerror = (error) => {
        console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
        console.log("WebSocket connection closed. Attempting to reconnect...");
        // Clean up heartbeat on close
        if (heartbeatIntervalId) {
            clearInterval(heartbeatIntervalId);
            heartbeatIntervalId = null;
        }
        // Clean up and attempt to reconnect after a delay.
        ws = null;
        setTimeout(connect, RECONNECT_INTERVAL);
    };
}

export function initializeWebSocket(handler) {
    if (ws) {
        // Already connected
        return;
    }
    messageHandler = handler;
    connect();
}

export function disconnectWebSocket() {
    if (ws) {
        ws.close();
        ws = null;
    }
    // Also clear heartbeat on explicit disconnect
    if (heartbeatIntervalId) {
        clearInterval(heartbeatIntervalId);
        heartbeatIntervalId = null;
    }
}
