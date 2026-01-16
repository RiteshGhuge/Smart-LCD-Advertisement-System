// [AUDIT] Use Vite environment variables for the API base URL for better configuration management.
// Fallback to the window's origin if not set.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || window.location.origin;

// Mock data is now only used if the URL explicitly includes 'mock'.
const MOCK_API_CALLS = API_BASE_URL.includes('mock');


// --- Helper functions for JWT management ---

let token = localStorage.getItem('jwt_token');

const getToken = () => {
    if (!token) {
        token = localStorage.getItem('jwt_token');
    }
    return token;
};

export const setToken = (newToken) => {
    token = newToken;
    if (newToken) {
        localStorage.setItem('jwt_token', newToken);
    } else {
        localStorage.removeItem('jwt_token');
    }
};

export const isLoggedIn = () => !!getToken();

/**
 * The main API call handler. It automatically adds the JWT Authorization header
 * to requests and handles token expiration by logging the user out.
 * @param {string} endpoint The API endpoint (e.g., '/admin/playlists').
 * @param {object} options Fetch options.
 */
const apiCall = async (endpoint, options = {}) => {
    if (MOCK_API_CALLS) {
        console.warn(`[API SIMULATION] MOCK_API_CALLS is enabled. Using mock data for ${endpoint}.`);
        await new Promise(resolve => setTimeout(resolve, 500));
        return handleMockData(endpoint, options);
    }
    
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
    };
    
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
            // [AUDIT] Unauthorized or token expired.
            // Log the user out and reload the page to go to the login screen.
            setToken(null);
            window.location.reload();
            throw new Error("Session expired. Please log in again.");
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ detail: 'An unknown API error occurred.' }));
            throw new Error(errorData.detail);
        }

        // For 204 No Content responses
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

// Note: `login` is a special case and does not use the main `apiCall` function
// because it needs to handle form data and doesn't send an auth token.
export const login = async (username, password) => {
    if (MOCK_API_CALLS) {
        console.warn("[API SIMULATION] Logging in with mock data.");
        await new Promise(resolve => setTimeout(resolve, 500));
        return { access_token: 'mock-jwt-token' };
    }
    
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

export const getDashboardStats = () => {
    if (MOCK_API_CALLS) {
        console.warn("[API SIMULATION] Fetching dashboard stats with mock data.");
        return Promise.resolve({
            totalMedia: 15,
            activePlaylist: 'Default Marketing Campaign',
            deviceStatus: 'Online',
        });
    }
    // Backend endpoint for dashboard stats is missing.
    throw new Error("Backend endpoint for dashboard stats is not implemented.");
};

export const getDeviceStatus = () => {
    if (MOCK_API_CALLS) {
        console.warn("[API SIMULATION] Fetching device status with mock data.");
        return Promise.resolve({
            deviceState: 'Online',
            lastSeen: new Date().toISOString(),
            nowPlaying: { content: 'Intro Video', type: 'video' },
            ipAddress: '192.168.1.100',
            uptime: '2 days, 5 hours',
        });
    }
    // Backend endpoint for device status is missing.
    throw new Error("Backend endpoint for device status is not implemented.");
};

export const getPlaybackLogs = () => {
    if (MOCK_API_CALLS) {
        console.warn("[API SIMULATION] Fetching playback logs with mock data.");
        return Promise.resolve([
            { id: 1, media: { id: 101, content: 'Promo Video A', type: 'video' }, playedAt: new Date().toISOString() },
            { id: 2, media: { id: 102, content: 'Brand Logo', type: 'image' }, playedAt: new Date(Date.now() - 3600000).toISOString() }, // 1 hour ago
            { id: 3, media: { id: 103, content: 'Text Ad: Sale!', type: 'text' }, playedAt: new Date(Date.now() - 7200000).toISOString() }, // 2 hours ago
        ]);
    }
    // Backend endpoint for playback logs is missing.
    throw new Error("Backend endpoint for playback logs is not implemented.");
};

export const getMyInfo = () => {
    if (MOCK_API_CALLS) {
        console.warn("[API SIMULATION] Fetching user info with mock data.");
        return Promise.resolve({
            username: 'mock-admin',
            email: 'mock@example.com',
        });
    }
    throw new Error("Backend endpoint for user info is not implemented.");
};

// --- Playlist Management (Protected) ---
export const savePlaylist = (playlistData) => {
    const method = playlistData.id ? 'PUT' : 'POST';
    const endpoint = playlistData.id ? `/api/v1/admin/playlists/${playlistData.id}` : '/api/v1/admin/playlists';
    return apiCall(endpoint, { method: method, body: JSON.stringify(playlistData) });
};

export const deletePlaylist = (id) => {
    if (MOCK_API_CALLS) {
        console.warn(`[API SIMULATION] Deleting playlist with ID ${id}.`);
        return Promise.resolve(null); // No content on successful delete
    }
    return apiCall(`/api/v1/admin/playlists/${id}`, { method: 'DELETE' });
};
// --- Unchanged functions below ---
export const getPlaylists = () => apiCall('/api/v1/admin/playlists');
export const getMedia = () => apiCall('/api/v1/admin/media');
// --- Media Management (Protected) ---
export const uploadMedia = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  // For file uploads, we let the browser set the Content-Type header.
  return apiCall('/api/v1/admin/media/upload', { method: 'POST', body: formData, headers: { 'Content-Type': undefined } });
};
export const deleteMedia = (id) => apiCall(`/api/v1/admin/media/${id}`, { method: 'DELETE' });

// --- Real-time Actions ---
export const forceRefreshDisplays = () => apiCall('/api/v1/admin/actions/refresh', { method: 'POST' });

// --- MOCK DATA (for development when API_BASE_URL is not set) ---
// No longer needed as mock data is handled within each API function.