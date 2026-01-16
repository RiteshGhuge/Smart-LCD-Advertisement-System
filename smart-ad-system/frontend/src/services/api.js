// ========================================================================
// API BASE URL CONFIGURATION
// ========================================================================
// This URL points to the backend server. It's configured via a .env file
// for easy management between development and production environments.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
// ========================================================================


/**
 * A helper function for making API requests.
 * @param {string} endpoint The API endpoint to call (e.g., '/api/v1/playlist/active').
 * @param {object} options Fetch options (method, headers, body, etc.).
 * @returns {Promise<any>} The JSON response from the API.
 */
async function fetchApi(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
  };

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, config);
    if (!response.ok) {
      // If the server responds with a non-2xx status, try to parse the error
      // message from the body, otherwise throw a generic error.
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.detail || `HTTP error! status: ${response.status}`);
    }
    // Handle cases where the response is empty (e.g., a 204 No Content)
    const text = await response.text();
    return text ? JSON.parse(text) : {};
  } catch (error) {
    console.error('API fetch error:', error);
    throw error;
  }
}

/**
 * Fetches the currently active playlist from the backend.
 * @returns {Promise<object>} The active playlist object.
 */
export const getActivePlaylist = () => {
  return fetchApi('/api/v1/playlist/active');
};

/**
 * Sends a log event to the backend to record that a media item has been played.
 * @param {number} mediaItemId The ID of the media item that was played.
 * @returns {Promise<object>} The created playback log entry.
 */
export const logPlayback = (mediaItemId) => {
  return fetchApi('/api/v1/playback/log', {
    method: 'POST',
    body: JSON.stringify({ media_item_id: mediaItemId }),
  });
};
