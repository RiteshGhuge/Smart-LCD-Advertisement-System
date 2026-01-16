import React, { memo } from 'react';
import './../styles/OfflineBadge.css';

const OfflineBadge = () => {
  return (
    <div className="offline-badge">
      <div className="offline-dot"></div>
      <p>OFFLINE</p>
    </div>
  );
};

// Memoize the component as it has no props and never needs to re-render.
export default memo(OfflineBadge);
