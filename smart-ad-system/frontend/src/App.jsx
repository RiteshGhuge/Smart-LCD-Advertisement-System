import React, { useState, useEffect, useCallback } from 'react';
import Player from './components/Player';
import Loader from './components/Loader';
import OfflineBadge from './components/OfflineBadge';
import { getActivePlaylist } from './services/api';
import { initializeWebSocket } from './services/websocket';
import './styles/App.css';

function App() {
  const [playlist, setPlaylist] = useState([]);
  const [playlistVersion, setPlaylistVersion] = useState(null);
  const [currentItemIndex, setCurrentItemIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  const fetchPlaylist = useCallback(async (isInitialLoad = false) => {
    if (isInitialLoad) {
        setLoading(true);
    }
    setError(null);

    try {
      const data = await getActivePlaylist();
      if (data.version !== playlistVersion) {
        console.log(`New playlist version detected: ${data.version}. Updating content.`);
        setPlaylistVersion(data.version);
        setPlaylist(data.items);
        setCurrentItemIndex(0);
      }
    } catch (err) {
      console.error("Failed to fetch playlist:", err);
      setError('Could not connect to server. Player will retry.');
    } finally {
      if (isInitialLoad) {
        setLoading(false);
      }
    }
  }, [playlistVersion]);

  // --- WebSocket and Polling Setup ---
  useEffect(() => {
    // 1. Initial fetch on load
    fetchPlaylist(true);
    
    // 2. Set up WebSocket for real-time notifications
    const handleWsMessage = (message) => {
        if (message.type === 'REFRESH_PLAYLIST') {
            console.log("Refresh signal received via WebSocket. Fetching new playlist...");
            fetchPlaylist(false);
        }
    };
    initializeWebSocket(handleWsMessage);

    // 3. Keep polling as a fallback mechanism in case WS disconnects
    const pollInterval = setInterval(() => fetchPlaylist(false), 60000);

    return () => {
      clearInterval(pollInterval);
      // Optional: disconnectWebSocket();
    };
  }, [fetchPlaylist]);
  
  // --- Offline Detection ---
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // --- Playback Logic ---
  const advanceToNextItem = useCallback(() => {
    if (playlist.length === 0) return;
    setCurrentItemIndex((prevIndex) => (prevIndex + 1) % playlist.length);
  }, [playlist.length]);

  const currentItem = playlist[currentItemIndex];

  const renderContent = () => {
    if (loading) {
      return <Loader message="Loading Playlist..." />;
    }
    if (error) {
      return <Loader message={error} isError={true} />;
    }
    if (!currentItem) {
      // [AUDIT] Handle empty playlist case to prevent blank screen.
      return <Loader message="No content scheduled for this time." isError={false} />;
    }
    return (
      <Player
        key={currentItem.id} // IMPORTANT: Key change unmounts/remounts the component
        item={currentItem}
        onEnded={advanceToNextItem}
        onItemError={advanceToNextItem} // [AUDIT] Add error handler to skip broken items.
      />
    );
  };

  return (
    <div className="app-container">
      {isOffline && <OfflineBadge />}
      {renderContent()}
    </div>
  );
}

export default App;
