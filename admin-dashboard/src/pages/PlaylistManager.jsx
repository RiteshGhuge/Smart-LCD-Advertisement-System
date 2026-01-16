import React, { useState, useEffect } from 'react';
import PlaylistForm from '../components/PlaylistForm';
import { getPlaylists, getMedia } from '../services/api';

const PlaylistManager = () => {
  const [playlists, setPlaylists] = useState([]);
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // State to manage which playlist is being edited or if a new one is being created
  const [editingPlaylist, setEditingPlaylist] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch both playlists and available media in parallel
      const [playlistsData, mediaData] = await Promise.all([
        getPlaylists(),
        getMedia(),
      ]);
      setPlaylists(playlistsData);
      setMedia(mediaData);
    } catch (err) {
      setError(`Failed to load data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateNew = () => {
    // Set up a new, empty playlist object to pass to the form
    setEditingPlaylist({
      id: null, // No ID yet
      name: 'New Playlist',
      items: [],
      isActive: false,
    });
  };

  const handleEdit = (playlist) => {
    setEditingPlaylist(playlist);
  };
  
  const handleCancelEdit = () => {
    setEditingPlaylist(null);
  };

  const handleSave = () => {
    // In a real app, this would trigger the API call from PlaylistForm
    // and then we'd refresh the list.
    fetchData(); // Refresh the list of playlists
    setEditingPlaylist(null); // Close the form
  };

  if (loading) {
    return <div className="page"><p>Loading playlists and media...</p></div>;
  }

  if (error) {
    return <div className="page"><p className="error-message">{error}</p></div>;
  }
  
  // If we are editing or creating a playlist, show the form
  if (editingPlaylist) {
    return (
      <PlaylistForm 
        playlist={editingPlaylist}
        availableMedia={media}
        onSave={handleSave}
        onCancel={handleCancelEdit}
      />
    );
  }

  // Otherwise, show the list of existing playlists
  return (
    <div className="page">
      <div className="page-header">
        <h1>Playlist Manager</h1>
        <button className="button-primary" onClick={handleCreateNew}>Create New Playlist</button>
      </div>

      <div className="page-section">
        <h2>Existing Playlists</h2>
        {playlists.length === 0 ? (
          <p>No playlists found. Click "Create New Playlist" to start.</p>
        ) : (
          <ul className="list-container">
            {playlists.map((playlist) => (
              <li key={playlist.id} className="list-item">
                <div className="list-item-main">
                  <strong>{playlist.name}</strong>
                  {playlist.isActive && <span className="status-badge active">Active</span>}
                  <span className="item-count">{playlist.items.length} items</span>
                </div>
                <div className="list-item-actions">
                  <button className="button-secondary" onClick={() => handleEdit(playlist)}>Edit</button>
                  <button className="button-danger">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default PlaylistManager;
