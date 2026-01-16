# Smart Ad System - Deployment Readme

This document provides a comprehensive guide for deploying, configuring, and managing the Smart Ad System. It covers the system's architecture, features, installation, and usage.

## 1. Project Overview

The Smart Ad System is a full-stack digital signage solution designed to display dynamic advertisements and content on a network of screens (kiosks). It consists of a FastAPI backend for API services and content management, a React-based display frontend for the kiosk screens, and a React-based admin dashboard for content scheduling and system monitoring. The system supports various media types (images, videos, text banners), playlist scheduling, and real-time content updates.

## 2. Final Architecture Overview

```mermaid
graph TD
    subgraph Kiosk Device (Raspberry Pi/Linux)
        Nginx --- Frontend(React Kiosk)
        Nginx --- Backend(FastAPI)
        Backend -- DB --> PostgreSQL
        Frontend -- WS --> Backend(WebSocket)
        Nginx -- Admin API --> AdminDashboard(React Admin)
    end
    subgraph Administrator (Desktop/Mobile)
        AdminDashboard -- HTTPS --> Nginx
    end
```

The system is designed for deployment primarily on a Raspberry Pi or similar Linux-based embedded system.

*   **Backend (FastAPI - Python)**: Provides RESTful APIs for media management, playlist management, user authentication, and serves WebSocket connections for real-time updates to display clients. It interacts with a PostgreSQL database.
*   **Database (PostgreSQL)**: Stores system data including user accounts, media item metadata, playlist definitions, scheduling information, and playback logs.
*   **Display Frontend (React)**: A web application running in a Chromium browser in kiosk mode. It fetches active playlists from the backend, displays media content, and sends playback logs. It maintains a WebSocket connection for real-time refresh signals.
*   **Admin Dashboard (React)**: A web application used by administrators to upload media, create and manage playlists, define schedules, and monitor device status. It communicates with the backend via authenticated HTTP requests.
*   **Nginx (Reverse Proxy/Web Server)**: Serves the static build files of both frontends and acts as a reverse proxy, forwarding API and WebSocket traffic to the backend. This setup handles SSL termination (if configured) and provides a unified access point.

## 3. Features Summary

*   **Content Management**: Upload and manage image and video media files.
*   **Playlist Creation**: Group media items into dynamic playlists.
*   **Flexible Scheduling**: Schedule playlists to play at specific times on specific days of the week.
*   **Priority-Based Playback**: Resolve scheduling conflicts using playlist priorities.
*   **Default/Fallback Playlists**: Ensure continuous content display even when no specific schedule matches.
*   **Real-time Updates**: Kiosk displays receive instant refresh signals via WebSockets when playlists or schedules change.
*   **Offline Playback Support**: Media is downloaded and cached locally on kiosk devices, ensuring uninterrupted playback even without an internet connection.
*   **Playback Logging**: Tracks which media items are played and when.
*   **Admin Dashboard**: Web-based interface for easy system administration.
*   **Secure Authentication**: Admin access is secured with JWT (JSON Web Tokens).
*   **Robust Kiosk Mode**: Chromium launched with flags for dedicated, full-screen digital signage.

## 4. System Requirements

*   **Operating System**: Linux (e.g., Raspberry Pi OS, Ubuntu, Debian)
*   **Python**: Python 3.9+
*   **Node.js & npm**: Node.js 18+ and npm 8+ (for building frontends)
*   **PostgreSQL**: Database server (can be on the same device or a remote server)
*   **Nginx**: Web server and reverse proxy
*   **Chromium Browser**: For the display kiosk
*   **Hardware**: Raspberry Pi 4 (recommended) or any compatible Linux device with sufficient resources.
    *   Minimum 2GB RAM
    *   Minimum 16GB SD card/eMMC/SSD

## 5. One-Command Installation Guide

This guide assumes a fresh Raspberry Pi OS (or similar Debian-based Linux) installation.

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/your-repo/smart-ad-system.git
    cd smart-ad-system
    ```

2.  **Run the Automated Installer**:
    The `install.sh` script automates most of the setup, including:
    *   Installing system dependencies (Python, Node.js, Nginx, PostgreSQL client, Chromium).
    *   Setting up Python virtual environments and installing backend dependencies.
    *   Building both React frontends.
    *   Configuring Nginx.
    *   Creating systemd services for the backend and kiosk.
    *   Setting up PostgreSQL database and user.

    ```bash
    sudo ./install.sh
    ```
    During the installation, you will be prompted to enter a password for the `smart_ad_user` PostgreSQL user.

3.  **Create the First Admin User**:
    After the installation, you need to create an administrator account for the dashboard.
    ```bash
    cd smart-ad-system/backend
    python create_admin.py
    ```
    Follow the prompts to set a username and password.

4.  **Reboot**:
    Reboot the system to ensure all services start correctly on boot.
    ```bash
    sudo reboot
    ```

## 6. Configuration Guide (.env explained)

The system relies on environment variables for configuration. An `.env.example` file is provided in the project root. You must copy relevant sections to `.env` files within `backend/`, `frontend/`, and `admin-dashboard/` subdirectories and customize them.

### `backend/.env` (from `smart-ad-system/backend/.env`)

*   **`DATABASE_URL`**:
    *   `postgresql+asyncpg://USER:PASSWORD@HOST:PORT/DATABASE_NAME`
    *   **Example**: `postgresql+asyncpg://smart_ad_user:your_db_password@localhost:5432/smart_ad_db`
    *   **Crucial**: Replace `your_db_password` with the password you set during `install.sh`.
*   **`JWT_SECRET_KEY`**:
    *   **Generate a strong, random key**: Use `openssl rand -hex 32` in your terminal.
    *   **Example**: `JWT_SECRET_KEY="a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5"`
*   **`BACKEND_URL`**:
    *   The base URL where the backend API is accessible.
    *   **Local**: `http://127.0.0.1:8000` or `http://localhost:8000` (if accessed directly).
    *   **Network**: `http://<Raspberry_Pi_IP>:8000`
    *   **Public (via Nginx/Cloudflare)**: `https://your.domain.com`
*   **`CLIENT_ORIGINS`**:
    *   A comma-separated list of URLs (frontend and admin dashboard) that are allowed to make requests to the backend (CORS policy).
    *   **Example**: `http://localhost:3000,http://localhost:3001,http://<Raspberry_Pi_IP>,https://your.admin.domain.com`
*   **`MAX_UPLOAD_SIZE_MB`**: Maximum allowed size for media file uploads (default: 100MB).
*   **`DOWNLOADER_TIMEOUT_SECONDS`**: Timeout for downloading remote media (default: 60s).
*   **`MEDIA_CHECK_INTERVAL`**: Interval for the backend to check for new remote media (default: 3600s = 1 hour).

### `frontend/.env` (from `smart-ad-system/frontend/.env`)

*   **`VITE_API_BASE_URL`**:
    *   The base URL of the backend API that the display frontend will connect to.
    *   **Local**: `http://localhost:8000` (if backend running on same Pi, directly accessible)
    *   **Network**: `http://<Raspberry_Pi_IP>:8000`
    *   **Public (via Nginx/Cloudflare)**: `https://your.domain.com`
    *   **Important**: If your backend is served over HTTPS, this MUST be an HTTPS URL (e.g., `https://your.domain.com`) to ensure WSS (secure WebSockets) are used.

### `admin-dashboard/.env` (from `admin-dashboard/.env`)

*   **`VITE_API_BASE_URL`**:
    *   The base URL of the backend API that the admin dashboard will connect to.
    *   **Local**: `http://localhost:8000` (if backend running on same Pi, directly accessible)
    *   **Network**: `http://<Raspberry_Pi_IP>:8000`
    *   **Public (via Nginx/Cloudflare)**: `https://your.domain.com`
    *   **Note**: The admin dashboard's `api.js` currently uses mock data for some endpoints (`Dashboard`, `Device Status`, `Logs`, `My Info`) if not connected to a fully implemented backend.

## 7. User Guide

### Display Screen (Kiosk)

*   **What it shows**: The display screen continuously plays media (images, videos, text banners) according to the currently active playlist determined by the backend's scheduling logic.
*   **How autoplay works**: Chromium is launched in kiosk mode with flags that enable media autoplay without user interaction. Videos will loop and images/text banners will display for their configured duration.
*   **Offline behavior**: Media files are downloaded and stored locally on the kiosk device. If the device loses internet connectivity, it will continue to play the last synchronized playlist from its local storage, ensuring uninterrupted display. Once connectivity is restored, it will re-synchronize with the backend.

### Admin Dashboard

*   **How to access admin dashboard**:
    *   **Local access**: If Nginx is configured on the Raspberry Pi, access via `http://<Raspberry_Pi_IP_Address>/admin` (or `http://localhost/admin` directly on the Pi's browser).
    *   **Public HTTPS access**: If using Nginx with SSL or a service like Cloudflare Tunnel, access via `https://your.admin.domain.com`.
*   **Login steps**:
    1.  Navigate to the Admin Dashboard URL.
    2.  Enter the username and password created via `python create_admin.py`.
    3.  Click "Sign In". Upon successful login, you will be redirected to the dashboard homepage.
*   **What admin can do**:
    *   **Upload media**: Go to "Media Manager" to upload new image or video files.
    *   **Manage playlists**: In "Playlist Manager", create new playlists, add/remove media items to them, and define their order and display duration.
    *   **Schedule content**: In "Playlist Manager", set `start_time`, `end_time`, `days_of_week`, `priority`, and `is_enabled` for each playlist. View the active schedule in "Schedule Calendar".
    *   **Trigger instant ads**: While not a direct feature, changing the active playlist or sending a "Refresh" signal (via the Device Status page) will immediately update the displays.
    *   **Monitor Device Status**: View the online/offline status, currently playing media, IP address, and uptime of connected kiosk devices.
    *   **View Playback Logs**: See a history of media playback events.
*   **Logout behavior**: Click the "Logout" button in the top bar. This clears your session token and redirects you to the login page.

## 8. Network & Access

*   **Local network access**: The backend typically listens on `0.0.0.0:8000`. The frontend is served by Nginx on port 80. Both are accessible from other devices on the local network if firewalls permit.
*   **Public access (HTTPS / Cloudflare)**: For secure remote access, it's recommended to set up a reverse proxy like Nginx with SSL (Let's Encrypt) or use a service like Cloudflare Tunnel. Nginx is pre-configured to handle `api/v1` and `ws` proxying.
*   **Ports used**:
    *   **80 (HTTP)**: By Nginx for frontend and API/WS proxying.
    *   **443 (HTTPS)**: (Optional) By Nginx for secure public access.
    *   **8000 (HTTP)**: By FastAPI backend (internal access, proxied by Nginx).
    *   **5432 (PostgreSQL)**: By PostgreSQL database (internal access).
*   **Security notes**:
    *   Always use strong, unique passwords for the PostgreSQL database user and admin dashboard user.
    *   Ensure `JWT_SECRET_KEY` is a long, random, and securely stored string.
    *   Restrict `CLIENT_ORIGINS` to only the domains/IPs you trust.
    *   Use HTTPS for any public-facing access to the admin dashboard.

## 9. Auto-Start & Recovery

*   **What starts automatically**:
    *   **FastAPI Backend**: Managed by `smart-ad-backend.service` (systemd). Starts after network and PostgreSQL are available.
    *   **Chromium Kiosk**: Managed by `smart-ad-kiosk.service` (systemd). Starts after the graphical environment and the backend service are ready.
*   **Behavior after reboot**: Both the backend and kiosk display will automatically start after a system reboot, resuming their operations.
*   **Crash recovery**: Both systemd services are configured with `Restart=always`. If either the backend or the Chromium kiosk process crashes, systemd will automatically restart them after a short delay (5 seconds for backend, 10 seconds for kiosk).

## 10. Final Deployment Checklist

✔ **Backend Running**: `sudo systemctl status smart-ad-backend.service` shows "active (running)".  
✔ **Admin Login Works**: Log in to the admin dashboard with your created credentials.  
✔ **HTTPS Enabled**: (Recommended for public access) Admin dashboard is accessible via HTTPS.  
✔ **WebSocket Working**: Display kiosk connects and receives refresh signals (check kiosk logs or backend logs).  
✔ **Kiosk Locked**: Chromium is running in full-screen kiosk mode without visible browser UI.  
✔ **Offline Playback Tested**: Disconnect network, verify kiosk continues to play stored media. Reconnect, verify re-synchronization.  
✔ **All Media Files Reachable**: Verify all media uploaded through the dashboard can be displayed on the kiosk.

## 11. Troubleshooting

*   **"Connection Refused" / Backend not starting**:
    *   **Cause**: PostgreSQL database might not be running or `DATABASE_URL` in `backend/.env` is incorrect. Firewall blocking port 5432 or 8000.
    *   **Fix**:
        *   Check PostgreSQL status: `sudo systemctl status postgresql`. Start if needed: `sudo systemctl start postgresql`.
        *   Verify `DATABASE_URL` in `backend/.env`.
        *   Check firewall rules (`ufw status`).
        *   View backend logs: `sudo journalctl -u smart-ad-backend.service -f`.
*   **Kiosk shows "Page Not Found" or blank screen**:
    *   **Cause**: Frontend not built, Nginx not running, or `KIOSK_URL` incorrect.
    *   **Fix**:
        *   Verify Nginx status: `sudo systemctl status nginx`.
        *   Check Nginx configuration: `sudo nginx -t`.
        *   Ensure frontend is built: `ls smart-ad-system/frontend/dist/index.html`. If not, `cd smart-ad-system/frontend && npm run build`.
        *   Check `KIOSK_URL` in `deploy/systemd/smart-ad-kiosk.service` and `backend/.env`'s `BACKEND_URL` are consistent.
        *   View kiosk logs: `sudo journalctl -u smart-ad-kiosk.service -f`.
*   **Admin Dashboard not loading / API errors**:
    *   **Cause**: Backend not running, incorrect `VITE_API_BASE_URL` in `admin-dashboard/.env`, or CORS issue.
    *   **Fix**:
        *   Verify backend status (see above).
        *   Check `VITE_API_BASE_URL` in `admin-dashboard/.env`.
        *   Verify `CLIENT_ORIGINS` in `backend/.env` includes the admin dashboard's URL.
        *   Check browser console for network errors.
*   **Media not appearing on kiosk / "Broken" image/video**:
    *   **Cause**: Media file not uploaded correctly, `local_path` issue, or media not included in an active playlist.
    *   **Fix**:
        *   Check "Media Manager" in Admin Dashboard to ensure media is listed.
        *   Verify media files exist on disk: `ls /home/pi/smart-ad-system/backend/media/images` or `videos`.
        *   Ensure media is part of an active, scheduled playlist.
        *   Check backend logs for any download or file-related errors.
*   **WebSocket disconnections / No real-time updates**:
    *   **Cause**: Backend WebSocket server not running, Nginx proxying issue, or network problems.
    *   **Fix**:
        *   Verify backend logs for WebSocket errors.
        *   Check Nginx configuration for `/ws` location block (ensure `proxy_set_header Upgrade` and `Connection` are correct).
        *   Ensure `BACKEND_URL` in `backend/.env` and `VITE_API_BASE_URL` in `frontend/.env` use consistent protocols (HTTP/HTTPS) if Nginx is involved.
