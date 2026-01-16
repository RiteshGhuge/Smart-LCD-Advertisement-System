import React, { memo } from 'react';

const MediaCard = ({ media, onDelete }) => {
  const { type, name, url, duration } = media;

  const isVideo = type === 'video';
  
  return (
    <div className="media-card">
      <div className="media-card-preview">
        {isVideo ? (
          <video src={url} muted playsInline />
        ) : (
          <img src={url} alt={name} />
        )}
        <span className="media-card-type">{type}</span>
      </div>
      <div className="media-card-info">
        <h4 className="media-card-name" title={name}>{name}</h4>
        {duration && <p className="media-card-duration">Duration: {duration}s</p>}
      </div>
      <div className="media-card-actions">
        <button onClick={onDelete} className="button-icon button-danger">
          {/* Simple 'X' for delete icon */}
          &#x2715; 
        </button>
      </div>
    </div>
  );
};

// Memoize the component to prevent re-renders when the parent grid re-renders.
export default memo(MediaCard);
