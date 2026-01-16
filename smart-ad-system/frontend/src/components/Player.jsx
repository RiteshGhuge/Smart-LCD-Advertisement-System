import React, { useEffect, useRef } from 'react';
import { logPlayback } from '../services/api';
import './../styles/Player.css';

// [AUDIT] Accept `onItemError` prop to allow parent component to handle failures.
const Player = ({ item, onEnded, onItemError }) => {
  const { id, type, src, content, duration } = item;
  const videoRef = useRef(null);

  // --- Effect for handling item display duration and error conditions ---
  useEffect(() => {
    let timer;
    
    // [AUDIT] Immediately skip items that are missing a source URL.
    if ((type === 'image' || type === 'video') && !src) {
        console.error(`Media item ${id} of type ${type} is missing a 'src' URL. Skipping.`);
        onItemError();
        return;
    }

    if (type === 'image' || type === 'text') {
      const displayDuration = (duration || 10) * 1000;
      timer = setTimeout(() => {
        logPlayback(id);
        onEnded();
      }, displayDuration);
    }
    
    if (type === 'video' && videoRef.current) {
        try {
            videoRef.current.play().catch(error => {
                console.error(`Video autoplay failed for src: ${src}:`, error);
                // If autoplay fails, skip to the next item.
                onItemError();
            });
        } catch (e) {
            console.error(`An unexpected error occurred trying to play video ${src}:`, e);
            onItemError();
        }
    }

    return () => {
      clearTimeout(timer);
    };
  }, [type, duration, onEnded, onItemError, id, src]);
  
  const handlePlaybackCompleted = () => {
    logPlayback(id);
    onEnded();
  };

  // [AUDIT] Generic error handler for media elements.
  const handleMediaError = (e) => {
      console.error(`Failed to load media: ${src}`, e);
      // Notify parent component to skip this item.
      onItemError();
  };

  // --- Render logic based on item type ---
  const renderContent = () => {
    switch (type) {
      case 'image':
        return (
          <img 
            src={src} 
            alt={content || 'Advertisement'} 
            className="media-item fade-in"
            onError={handleMediaError} // [AUDIT] Add error handler
          />
        );
      
      case 'video':
        return (
          <video
            ref={videoRef}
            src={src}
            muted
            playsInline
            onEnded={handlePlaybackCompleted}
            onError={handleMediaError} // [AUDIT] Add error handler
            className="media-item fade-in"
          />
        );
        
      case 'text':
        return (
          <div className="text-banner-container fade-in">
            <h1 className="text-banner-content">{content}</h1>
          </div>
        );
        
      default:
        console.error(`Unknown player item type: ${type}. Skipping.`);
        // [AUDIT] Call onItemError immediately for unknown types.
        setTimeout(onItemError, 100); 
        return <div className="media-item fade-in">Unsupported content type: {type}</div>;
    }
  };

  return <div className="player-wrapper">{renderContent()}</div>;
};

export default Player;
