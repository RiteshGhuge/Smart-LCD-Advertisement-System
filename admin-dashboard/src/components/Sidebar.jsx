import React from 'react';
import { NavLink } from 'react-router-dom';

// A simple array to define our navigation links
const navLinks = [
  { to: '/', text: 'Dashboard' },
  { to: '/media', text: 'Media Manager' },
  { to: '/playlists', text: 'Playlists' },
  { to: '/schedule', text: 'Schedule Calendar' },
  { to: '/device', text: 'Device Status' },
  { to: '/logs', text: 'Logs' },
];

const Sidebar = () => {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2>Admin Menu</h2>
      </div>
      <nav className="sidebar-nav">
        <ul>
          {navLinks.map((link) => (
            <li key={link.to}>
              <NavLink 
                to={link.to}
                // `react-router-dom` adds the 'active' class to the active link
                // We use end={true} for the root path to avoid it matching all routes
                end={link.to === '/'}
              >
                {link.text}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-footer">
        <p>Signage System v1.0</p>
      </div>
    </aside>
  );
};

export default Sidebar;
