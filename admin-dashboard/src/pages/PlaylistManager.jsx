import React, { useState, useEffect } from 'react';
import PlaylistForm from '../components/PlaylistForm';
import { getPlaylists, getMedia, deletePlaylist as apiDeletePlaylist } from '../services/api';

const PlaylistManager = () => {
  const [playlists, setPlaylists] = useState([]);
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [editingPlaylist, setEditingPlaylist] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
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
    setEditingPlaylist({
      id: null,
      name: 'New Playlist',
      items: [],
      is_enabled: true,
      is_default: false,
    });
  };

  const handleEdit = (playlist) => {
    setEditingPlaylist(playlist);
  };
  
  const handleCancelEdit = () => {
    setEditingPlaylist(null);
  };

  const handleSave = () => {
    fetchData();
    setEditingPlaylist(null);
  };

  const handleDelete = async (playlistId) => {
    if (window.confirm("Are you sure you want to delete this playlist? This action cannot be undone.")) {
      try {
        await apiDeletePlaylist(playlistId);
        fetchData(); // Refresh list after deletion
      } catch (err) {
        setError(`Failed to delete playlist: ${err.message}`);
      }
    }
  };

  if (loading) {
    return <div className="page"><p>Loading playlists and media...</p></div>;
  }

  if (error) {
    return <div className="page"><p className="error-message">{error}</p></div>;
  }
  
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
                  {playlist.is_enabled && <span className="status-badge active">Enabled</span>} 
                  {playlist.is_default && <span className="status-badge default">Default</span>}
                  <span className="item-count">{playlist.items.length} items</span>
                </div>
                <div className="list-item-actions">
                  <button className="button-secondary" onClick={() => handleEdit(playlist)}>Edit</button>
                  <button className="button-danger" onClick={() => handleDelete(playlist.id)}>Delete</button>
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
