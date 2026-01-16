import React, { useState } from 'react';
import { savePlaylist } from '../services/api';

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const PlaylistForm = ({ playlist: initialPlaylist, availableMedia, onSave, onCancel }) => {
  const [playlist, setPlaylist] = useState({
      ...initialPlaylist,
      days_of_week: initialPlaylist.days_of_week || []
  });
  // [AUDIT] Renamed `saving` to `isSubmitting` for clarity and added validation error state.
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handlePlaylistInfoChange = (e) => {
    const { name, value, type, checked } = e.target;
    setPlaylist(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };
  
  const handleDayChange = (dayIndex) => {
    setPlaylist(prev => {
        const days = [...prev.days_of_week];
        if(days.includes(dayIndex)) {
            return { ...prev, days_of_week: days.filter(d => d !== dayIndex) };
        } else {
            return { ...prev, days_of_week: [...days, dayIndex] };
        }
    });
  };

  const handleAddItem = (type) => {
    const newItem = {
      // Use a simple random number for the key, as it's temporary for the UI
      id: `temp-${Math.random()}`, type: type, content: '',
      duration: 10, mediaId: null,
    };
    setPlaylist(prev => ({ ...prev, items: [...prev.items, newItem] }));
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...playlist.items];
    newItems[index][field] = value;
    if (field === 'mediaId') {
        const selectedMedia = availableMedia.find(m => m.id === parseInt(value));
        if (selectedMedia) {
             // Automatically set type and content based on selected media
            newItems[index]['type'] = selectedMedia.type;
            newItems[index]['content'] = selectedMedia.content;
            if (selectedMedia.type === 'image') {
                newItems[index]['duration'] = selectedMedia.duration || 10;
            }
        }
    }
    setPlaylist(prev => ({ ...prev, items: newItems }));
  };

  const handleRemoveItem = (index) => {
    const newItems = playlist.items.filter((_, i) => i !== index);
    setPlaylist(prev => ({ ...prev, items: newItems }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // --- [AUDIT] Enhanced Client-side validation ---
    if (!playlist.name || playlist.name.trim() === '') {
      setFormError("Playlist Name cannot be empty.");
      return;
    }
    if (playlist.is_enabled) {
      if (!playlist.start_time || !playlist.end_time) {
        setFormError("If scheduling is enabled, you must provide a start and end time.");
        return;
      }
       if (playlist.start_time >= playlist.end_time) {
        setFormError("End time must be after start time.");
        return;
      }
      if (playlist.days_of_week.length === 0) {
        setFormError("If scheduling is enabled, you must select at least one day of the week.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await savePlaylist(playlist);
      alert('Playlist saved successfully!'); // Simple feedback as per audit constraints
      onSave();
    } catch (err) {
      setFormError(`Failed to save playlist: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>{playlist.id ? 'Edit Playlist' : 'Create New Playlist'}</h1>
        <div>
          {/* [AUDIT] Disable cancel button during submission */}
          <button className="button-secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
          <button className="button-primary" onClick={handleSubmit} disabled={isSubmitting} style={{marginLeft: '1rem'}}>
            {isSubmitting ? 'Saving...' : 'Save Playlist'}
          </button>
        </div>
      </div>
      
      {formError && <p className="error-message" role="alert">{formError}</p>}
      
      {/* [AUDIT] Add a fieldset to disable the entire form during submission */}
      <fieldset disabled={isSubmitting} className="form-fieldset">
        <form onSubmit={handleSubmit} className="form-layout playlist-form">
          {/* --- Playlist Details Section --- */}
          <div className="page-section">
              <h2>Playlist Details</h2>
              <div className="form-group">
                  <label htmlFor="name">Playlist Name</label>
                  <input type="text" id="name" name="name" value={playlist.name} onChange={handlePlaylistInfoChange} required />
              </div>
               <div className="form-group">
                  <label><input type="checkbox" name="is_default" checked={playlist.is_default || false} onChange={handlePlaylistInfoChange}/> Set as Fallback (Default) Playlist</label>
                  <small>If no other schedule matches, the default playlist will be played.</small>
              </div>
          </div>

          {/* --- Scheduling Section --- */}
          <div className="page-section">
              <h2>Scheduling</h2>
              <div className="form-group">
                  <label><input type="checkbox" name="is_enabled" checked={playlist.is_enabled || false} onChange={handlePlaylistInfoChange}/> Enable Schedule for this Playlist</label>
              </div>
              <div className="form-grid">
                  <div className="form-group">
                      <label htmlFor="start_time">Start Time</label>
                      <input type="time" id="start_time" name="start_time" value={playlist.start_time || ''} onChange={handlePlaylistInfoChange} />
                  </div>
                  <div className="form-group">
                      <label htmlFor="end_time">End Time</label>
                      <input type="time" id="end_time" name="end_time" value={playlist.end_time || ''} onChange={handlePlaylistInfoChange} />
                  </div>
                  <div className="form-group">
                      <label htmlFor="priority">Priority</label>
                      <input type="number" id="priority" name="priority" value={playlist.priority || 0} onChange={handlePlaylistInfoChange} />
                      <small>If schedules overlap, higher priority wins.</small>
                  </div>
              </div>
              <div className="form-group">
                  <label>Days of the Week</label>
                  <div className="checkbox-group">
                      {DAYS.map((day, index) => (
                          <label key={index}>
                              <input type="checkbox" checked={playlist.days_of_week.includes(index)} onChange={() => handleDayChange(index)} /> {day}
                          </label>
                      ))}
                  </div>
              </div>
          </div>

          {/* --- Playlist Items Section --- */}
          <div className="page-section">
            <h2>Playlist Items</h2>
            <div className="playlist-items-list">
              {playlist.items.map((item, index) => (
                <div key={item.id} className="playlist-item-editor">
                  <span className="item-number">{index + 1}</span>
                  <div className="item-controls">
                    {item.type === 'text' && (
                       <div className="form-group">
                          <label>Text Content</label>
                          <input type="text" value={item.content} onChange={(e) => handleItemChange(index, 'content', e.target.value)} />
                       </div>
                    )}
                    {(item.type === 'image' || item.type === 'video') && (
                      <div className="form-group">
                          <label>Select Media</label>
                          <select value={item.mediaId || ''} onChange={(e) => handleItemChange(index, 'mediaId', e.target.value)}>
                              <option value="" disabled>-- Choose Media --</option>
                              {availableMedia.filter(m => m.type === item.type).map(media => (
                                  <option key={media.id} value={media.id}>{media.content}</option>
                              ))}
                          </select>
                      </div>
                    )}
                    {item.type !== 'video' && (
                      <div className="form-group">
                          <label>Duration (s)</label>
                          <input type="number" value={item.duration || 10} min="1" onChange={(e) => handleItemChange(index, 'duration', e.target.value)} />
                      </div>
                    )}
                  </div>
                  <button type="button" className="button-icon button-danger" onClick={() => handleRemoveItem(index)}>&#x2715;</button>
                </div>
              ))}
               {playlist.items.length === 0 && <p>This playlist is empty. Add an item below.</p>}
            </div>

            <div className="quick-actions">
              <h3>Add Item:</h3>
              <button type="button" className="button-secondary" onClick={() => handleAddItem('image')}>Add Image</button>
              <button type="button" className="button-secondary" onClick={() => handleAddItem('video')}>Add Video</button>
              <button type="button" className="button-secondary" onClick={() => handleAddItem('text')}>Add Text</button>
            </div>
          </div>
        </form>
      </fieldset>
    </div>
  );
};

// Memoize the component to prevent re-renders when the parent page's state changes.
export default memo(PlaylistForm);
