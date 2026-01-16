import React, { memo } from 'react';

/**
 * A simple, reusable modal component.
 * It renders its children inside a modal dialog.
 */
const Modal = ({ title, onClose, children }) => {
  // Prevent clicks inside the modal from closing it
  const handleModalContentClick = (e) => {
    e.stopPropagation();
  };

  return (
    // The modal overlay, which covers the entire screen
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={handleModalContentClick}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button onClick={onClose} className="button-icon close-button">
            &#x2715; {/* Close icon */}
          </button>
        </div>
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );
};

// Memoize the component to prevent re-renders when the parent page's state changes.
export default memo(Modal);
