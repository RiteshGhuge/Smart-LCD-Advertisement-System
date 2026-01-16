import React, { memo } from 'react';
import './../styles/Loader.css';

const Loader = ({ message, isError = false }) => {
  return (
    <div className="loader-container">
      {!isError && <div className="spinner"></div>}
      {isError && <div className="error-icon">!</div>}
      <p className={`loader-message ${isError ? 'error' : ''}`}>{message}</p>
    </div>
  );
};

// Memoize the component to prevent re-renders if props haven't changed.
export default memo(Loader);
