import React, { useState, useEffect } from 'react';
import MediaCard from '../components/MediaCard';
import Modal from '../components/Modal';
import { getMedia, uploadMedia, deleteMedia as apiDeleteMedia } from '../services/api';

const MediaManager = () => {
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState(null);
  
  // State for delete confirmation modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [mediaToDelete, setMediaToDelete] = useState(null);

  const fetchMedia = async () => {
    setLoading(true);
    try {
      const data = await getMedia();
      setMedia(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    // Basic file type validation
    if (selectedFile && (selectedFile.type.startsWith('image/') || selectedFile.type.startsWith('video/'))) {
      setFile(selectedFile);
      setError('');
    } else {
      setFile(null);
      setError('Invalid file type. Please select an image or video.');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      await uploadMedia(file);
      // After successful upload, refresh the media list
      fetchMedia();
      setFile(null); // Clear the file input
      e.target.reset(); // Reset the form
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteClick = (mediaItem) => {
    setMediaToDelete(mediaItem);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!mediaToDelete) return;
    try {
      await apiDeleteMedia(mediaToDelete.id);
      // Refresh list after deleting
      setMedia(media.filter(item => item.id !== mediaToDelete.id));
    } catch (err) {
      setError(`Delete failed: ${err.message}`);
    } finally {
      setShowDeleteModal(false);
      setMediaToDelete(null);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Media Manager</h1>
      </div>

      {/* --- Upload Section --- */}
      <div className="page-section form-section">
        <h2>Upload New Media</h2>
        <form onSubmit={handleUpload} className="form-layout">
          <div className="form-group">
            <label htmlFor="media-file">Select Image or Video File</label>
            <input type="file" id="media-file" onChange={handleFileChange} accept="image/*,video/*" />
          </div>
          {error && <p className="error-message">{error}</p>}
          <button type="submit" className="button-primary" disabled={uploading || !file}>
            {uploading ? 'Uploading...' : 'Upload'}
          </button>
        </form>
      </div>

      {/* --- Media Library Section --- */}
      <div className="page-section">
        <h2>Media Library</h2>
        {loading && <p>Loading media...</p>}
        {!loading && media.length === 0 && <p>No media found on the device.</p>}
        <div className="media-grid">
          {media.map((item) => (
            <MediaCard key={item.id} media={{ 
              ...item, 
              name: item.content, 
              url: item.local_path ? `/api/v1/media/${item.type === 'video' ? 'videos' : 'images'}/${item.local_path.split('/').pop()}` : item.remote_url 
            }} onDelete={() => handleDeleteClick(item)} />
          ))}
        </div>
      </div>
      
      {/* --- Delete Confirmation Modal --- */}
      {showDeleteModal && (
        <Modal title="Confirm Deletion" onClose={() => setShowDeleteModal(false)}>
          <p>Are you sure you want to delete the file "{mediaToDelete?.name}"?</p>
          <p>This action cannot be undone.</p>
          <div className="modal-actions">
            <button className="button-secondary" onClick={() => setShowDeleteModal(false)}>Cancel</button>
            <button className="button-danger" onClick={confirmDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default MediaManager;
