import React, { useState, useEffect } from 'react';
import { getDashboardStats } from '../services/api';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalMedia: 0,
    activePlaylist: 'None',
    deviceStatus: 'Unknown',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      // This is a placeholder for an API call to get dashboard summary data.
      const data = await getDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <button className="button-primary" onClick={fetchStats} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      
      {error && <p className="error-message">Failed to load dashboard data: {error}</p>}

      <div className="dashboard-grid">
        <div className="card">
          <h3 className="card-title">Total Media Items</h3>
          {loading ? <div className="skeleton-text"></div> : <p className="card-stat">{stats.totalMedia}</p>}
          <p className="card-description">Images and videos stored on the device.</p>
        </div>

        <div className="card">
          <h3 className="card-title">Active Playlist</h3>
          {loading ? <div className="skeleton-text"></div> : <p className="card-stat">{stats.activePlaylist}</p>}
          <p className="card-description">The playlist currently playing on the display.</p>
        </div>

        <div className="card">
          <h3 className="card-title">Device Status</h3>
          {loading ? <div className="skeleton-text"></div> : 
            <p className={`card-stat status-${stats.deviceStatus?.toLowerCase()}`}>
              {stats.deviceStatus}
            </p>
          }
          <p className="card-description">Real-time status of the Raspberry Pi player.</p>
        </div>
      </div>

      <div className="page-section">
        <h2>Quick Actions</h2>
        <div className="quick-actions">
          {/* In a real app, these would link to other pages or trigger modals */}
          <button className="button-secondary">Upload New Media</button>
          <button className="button-secondary">Create New Playlist</button>
          <button className="button-danger">Reboot Device</button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
