import React from 'react';

const Topbar = ({ onLogout }) => {
  return (
    <header className="topbar">
      <div className="topbar-welcome">
        {/* This could be dynamic, e.g., "Welcome, Admin!" */}
        <span>Welcome!</span>
      </div>
      <div className="topbar-actions">
        <button className="button-danger" onClick={onLogout}>
          Logout
        </button>
      </div>
    </header>
  );
};

export default Topbar;
