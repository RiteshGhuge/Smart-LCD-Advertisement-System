import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { isLoggedIn, setToken } from './services/api';

// Import Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MediaManager from './pages/MediaManager';
import PlaylistManager from './pages/PlaylistManager';
import DeviceStatus from './pages/DeviceStatus';
import Logs from './pages/Logs';
import ScheduleCalendar from './pages/ScheduleCalendar';

// Import Components
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';

/**
 * A simple hook to manage the application's authentication state,
 * backed by localStorage for persistence.
 */
function useAuth() {
  // Initialize state from localStorage
  const [isAuthenticated, setIsAuthenticated] = useState(isLoggedIn());

  const login = (token) => {
    setToken(token);
    setIsAuthenticated(true);
  };

  const logout = () => {
    setToken(null);
    setIsAuthenticated(false);
  };

  return { isAuthenticated, login, logout };
}

/**
 * A wrapper for protected routes that redirects to the login page if not authenticated.
 */
const ProtectedRoute = ({ isAuthenticated, children }) => {
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  const { isAuthenticated, login, logout } = useAuth();

  // If not authenticated, we only render the Login page.
  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={login} />} />
        {/* Any other route redirects to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  // If authenticated, render the full dashboard layout.
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Topbar onLogout={logout} />
        <main className="page-content">
          <Routes>
            <Route path="/" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Dashboard /></ProtectedRoute>} />
            <Route path="/media" element={<ProtectedRoute isAuthenticated={isAuthenticated}><MediaManager /></ProtectedRoute>} />
            <Route path="/playlists" element={<ProtectedRoute isAuthenticated={isAuthenticated}><PlaylistManager /></ProtectedRoute>} />
            <Route path="/device" element={<ProtectedRoute isAuthenticated={isAuthenticated}><DeviceStatus /></ProtectedRoute>} />
            <Route path="/schedule" element={<ProtectedRoute isAuthenticated={isAuthenticated}><ScheduleCalendar /></ProtectedRoute>} />
            <Route path="/logs" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Logs /></ProtectedRoute>} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            {/* Redirect any unknown paths to the dashboard */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default App;