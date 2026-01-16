// ========================================================================
// API BASE URL CONFIGURATION
// ========================================================================
const API_BASE_URL = 'http://localhost:8000';

// --- Helper functions for JWT management ---

let token = localStorage.getItem('jwt_token');

const getToken = () => {
    if (!token) {
        token = localStorage.getItem('jwt_token');
    }
    return token;
};

const setToken = (newToken) => {
    token = newToken;
    if (newToken) {
        localStorage.setItem('jwt_token', newToken);
    } else {
        localStorage.removeItem('jwt_token');
    }
};

const isLoggedIn = () => !!getToken();

/**
 * The main API call handler. It automatically adds the JWT Authorization header
 * to requests and handles token expiration by logging the user out.
 * @param {string} endpoint The API endpoint (e.g., '/admin/playlists').
 * @param {object} options Fetch options.
 */
const apiCall = async (endpoint, options = {}) => {
    const headers = {
        ...options.headers,
    };

    if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }
    
    const currentToken = getToken();
    if (currentToken) {
        headers['Authorization'] = `Bearer ${currentToken}`;
    }

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers,
        });

        if (response.status === 401) {
            setToken(null);
            if (window.location.pathname.includes('dashboard')) {
                window.location.href = 'login.html';
            }
            throw new Error("Session expired. Please log in again.");
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ detail: 'An unknown API error occurred.' }));
            throw new Error(errorData.detail);
        }

        if (response.status === 204) {
            return null;
        }

        return response.json();
    } catch (error) {
        console.error(`[API Error] ${error.message}`);
        throw error;
    }
};

// --- API Functions ---

const login = async (username, password) => {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    const response = await fetch(`${API_BASE_URL}/api/v1/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'Incorrect username or password.' }));
        throw new Error(errorData.detail);
    }
    return response.json();
};

const getPlaylists = () => apiCall('/api/v1/admin/playlists');
const savePlaylist = (playlistData) => {
    const method = playlistData.id ? 'PUT' : 'POST';
    const endpoint = playlistData.id ? `/api/v1/admin/playlists/${playlistData.id}` : '/api/v1/admin/playlists';
    return apiCall(endpoint, { method: method, body: JSON.stringify(playlistData) });
};
const deletePlaylist = (id) => apiCall(`/api/v1/admin/playlists/${id}`, { method: 'DELETE' });

const getMedia = () => apiCall('/api/v1/admin/media');
const uploadMedia = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiCall('/api/v1/admin/media/upload', { method: 'POST', body: formData });
};
const deleteMedia = (id) => apiCall(`/api/v1/admin/media/${id}`, { method: 'DELETE' });

const forceRefreshDisplays = () => apiCall('/api/v1/admin/actions/refresh', { method: 'POST' });

const getActivePlaylist = () => apiCall('/api/v1/playlist/active');

const logPlayback = (mediaItemId) => {
  return apiCall('/api/v1/playback/log', {
    method: 'POST',
    body: JSON.stringify({ media_item_id: mediaItemId }),
  });
};

// --- WebSocket ---
let ws = null;
let messageHandler = null;
const RECONNECT_INTERVAL = 5000;
let heartbeatIntervalId = null;

function getWebSocketURL() {
    const url = new URL(API_BASE_URL);
    const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${url.host}/ws/display`;
}

function connectWebSocket() {
    const wsUrl = getWebSocketURL();
    console.log(`Attempting to connect to WebSocket at ${wsUrl}`);
    
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log("WebSocket connection established.");
        if (heartbeatIntervalId) clearInterval(heartbeatIntervalId);
        heartbeatIntervalId = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send("PING");
            }
        }, 30000);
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
        if (heartbeatIntervalId) clearInterval(heartbeatIntervalId);
        ws = null;
        setTimeout(connectWebSocket, RECONNECT_INTERVAL);
    };
}

function initializeWebSocket(handler) {
    if (ws) return;
    messageHandler = handler;
    connectWebSocket();
}

function disconnectWebSocket() {
    if (ws) {
        ws.close();
        ws = null;
    }
    if (heartbeatIntervalId) clearInterval(heartbeatIntervalId);
}
