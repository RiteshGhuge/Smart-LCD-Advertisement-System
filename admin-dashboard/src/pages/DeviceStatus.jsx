import React, { useState, useEffect } from 'react';
import { getDeviceStatus, forceRefreshDisplays } from '../services/api';

const DeviceStatus = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getDeviceStatus();
      setStatus(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  
  const handleForceRefresh = async () => {
    setIsRefreshing(true);
    try {
        const response = await forceRefreshDisplays();
        alert(response.message || 'Refresh signal sent successfully!');
    } catch(err) {
        alert(`Failed to send refresh signal: ${err.message}`);
    } finally {
        setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !status) {
    return <div className="page"><p>Loading device status...</p></div>;
  }

  if (error) {
    return <div className="page"><p className="error-message">Failed to load device status: {error}</p></div>;
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Device Status</h1>
        <button className="button-primary" onClick={fetchStatus} disabled={loading}>
          {loading ? 'Checking...' : 'Check Now'}
        </button>
      </div>

      <div className="page-section">
        <div className="card-grid-single">
          <div className="card">
            <h3 className="card-title">Player Status</h3>
            <p className={`card-stat status-${status?.deviceState?.toLowerCase()}`}>
              {status?.deviceState || 'Unknown'}
            </p>
            <p className="card-description">Last seen: {status ? new Date(status.lastSeen).toLocaleString() : 'N/A'}</p>
          </div>
          <div className="card">
            <h3 className="card-title">Currently Playing</h3>
            <p className="card-stat-small">{status?.nowPlaying?.content || 'N/A'}</p>
            <p className="card-description">Type: {status?.nowPlaying?.type || 'N/A'}</p>
          </div>
          <div className="card">
            <h3 className="card-title">Device Info</h3>
            <p className="card-description"><strong>IP Address:</strong> {status?.ipAddress || 'Unknown'}</p>
            <p className="card-description"><strong>Uptime:</strong> {status?.uptime || 'Unknown'}</p>
          </div>
        </div>
      </div>
      
      <div className="page-section">
        <h2>Remote Actions</h2>
        <div className="quick-actions">
          <button className="button-secondary" onClick={handleForceRefresh} disabled={isRefreshing}>
            {isRefreshing ? 'Sending...' : 'Force Refresh Displays'}
          </button>
          <button className="button-danger">Reboot Device</button>
          <button className="button-danger">Shutdown Device</button>
        </div>
      </div>

    </div>
  );
};

export default DeviceStatus;
