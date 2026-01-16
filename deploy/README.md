# Smart Ad System - Deployment Guide

This document provides a comprehensive guide for deploying, configuring, and managing the Smart Ad System. It covers the system's architecture, features, installation, and usage.

## 1. Project Overview

The Smart Ad System is a full-stack digital signage solution designed to display dynamic advertisements on a network of screens. Built with an offline-first and security-first approach, it consists of a FastAPI backend, a PostgreSQL database, and a vanilla HTML/CSS/JS frontend. It supports various media types, complex content scheduling, and real-time updates over WebSockets.

## 2. Final Architecture

```mermaid
graph TD
    subgraph "Administrator (Remote)"
        A[Admin Browser] -- HTTPS --> NGINX
    end

    subgraph "Kiosk Device (e.g., Raspberry Pi)"
        style Kiosk Device fill:#f9f9f9,stroke:#333,stroke-width:2px

        subgraph "User Space"
            K[Kiosk Browser] -- Loads from --> NGINX
            K -- WS/WSS --> NGINX
        end

        subgraph "Services"
            NGINX(Nginx) -- Serves Static Files --> K
            NGINX -- Reverse Proxy --> B
            B(Backend - FastAPI) -- Manages --> DB[(PostgreSQL)]
            B -- Serves Media --> K
        end
    end

    A -- Manages Content --> B
```

*   **Backend (FastAPI)**: A Python-based API for media management, playlist scheduling, user authentication, and serving WebSocket connections for real-time updates.
*   **Database (PostgreSQL)**: Stores system data including admin accounts, media metadata, playlists, schedules, and playback logs.
*   **Display Frontend (HTML/CSS/JS)**: A lightweight web page running in a locked-down Chromium browser (kiosk mode). It fetches the active playlist, renders content, and listens for real-time refresh signals.
*   **Admin Dashboard (HTML/CSS/JS)**: A secure web interface for administrators to upload media, create playlists, define schedules, and force-refresh displays.
*   **Nginx (Reverse Proxy)**: The hardened entry point to the system. It enforces HTTPS, serves all frontend files, and securely proxies API and WebSocket traffic to the backend.

## 3. Core Features

*   **Multi-Media Support**: Plays images, videos, and fullscreen text banners.
*   **Advanced Scheduling**: Schedule playlists by time of day and day of week.
*   **Priority & Fallback**: A priority system resolves overlapping schedules, and a default playlist ensures content is always displayed.
*   **Instant Updates**: Changes to playlists are pushed to all displays instantly via WebSockets. An admin can also trigger a forced refresh for all screens from the dashboard.
*   **Offline-First Playback**: The display client caches the playlist and media. If the device goes offline, it continues to play content seamlessly.
*   **Secure by Default**: Enforces HTTPS and WSS, with a secure admin login (JWT) and a hardened Nginx configuration.
*   **Automated Management**: Background services automatically download new media and clean up old, unused files.
*   **Zero-Touch Deployment**: A one-command installation script prepares a fresh Raspberry Pi OS from start to finish.
*   **Resilient Auto-Start**: `systemd` services ensure the backend and kiosk browser automatically start on boot and restart if they crash.

## 4. System Requirements

*   **OS**: Raspberry Pi OS, or any Debian/Ubuntu-based Linux distribution.
*   **Hardware**: Raspberry Pi 4 (2GB+ recommended) or any compatible Linux device.
*   **Storage**: 16GB+ SD card, eMMC, or SSD.

## 5. One-Command Installation

This process automates the entire setup on a fresh, compatible OS.

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/your-repo/smart-ad-system.git
    cd smart-ad-system
    ```

2.  **Run the Automated Installer**:
    The `install.sh` script handles everything. Run it with `sudo`.
    ```bash
    sudo ./install.sh
    ```
    During the installation, you will be prompted to set up credentials for the database and the first admin user. **Write these down!**

3.  **Reboot**:
    After the script finishes, reboot the system to start all services.
    ```bash
    sudo reboot
    ```
    The system is now fully operational.

## 6. Configuration

The `install.sh` script handles almost all configuration. Key files are:

*   `/etc/default/smart-ad-system`: Server-side environment variables (database URL, JWT secret, etc.).
*   `/etc/nginx/sites-available/smart-ad-system`: The Nginx configuration file.
*   `frontend/config.js`: Contains the `API_BASE_URL`, which is set during installation to point to the local Nginx proxy.

## 7. User Guide

### Display Screen (Kiosk)

The display screen requires no user interaction. It automatically starts after boot and will begin playing content. It will continue to run and will recover from crashes or power loss.

### Admin Dashboard

*   **How to Access**:
    Navigate to `https://<Raspberry_Pi_IP_Address>/admin`.
    *You will see a browser privacy warning because the installer generates a self-signed SSL certificate. This is safe to bypass for a local network device.*

*   **Login**:
    Use the admin username and password you created during the `install.sh` process.

*   **Dashboard Features**:
    *   **Dashboard**: The main landing page. Contains a "Force Refresh All Displays" button for pushing immediate, system-wide content updates.
    *   **Media Manager**: Upload, view, and delete your image and video files.
    *   **Playlists**: Create and edit playlists. Here you can:
        *   Give the playlist a name.
        *   Set its schedule (start/end times, days of the week).
        *   Set its priority.
        *   Mark it as a "Default" fallback.
        *   Select which media items to include.

*   **Logout**:
    Click the "Logout" button. This securely clears your session and returns you to the login page.

## 8. Network & Security

*   **Ports**:
    *   **443 (HTTPS)**: The primary port, managed by Nginx. All traffic is served over HTTPS.
    *   **80 (HTTP)**: Listens only to permanently redirect all traffic to port 443.
    *   **8000 & 5432**: Backend and database ports. **Not** exposed externally; only accessible via Nginx proxy or locally.
*   **SSL/TLS**: The installation generates a self-signed certificate for immediate use. For public-facing deployments, this should be replaced with a certificate from a trusted authority like Let's Encrypt.
*   **Authentication**: Admin access is protected by JWTs, which are transmitted securely over HTTPS. API endpoints are protected against unauthorized access.

## 9. Final Deployment Checklist

✔ **Installation Complete**: The `install.sh` script ran successfully.  
✔ **System Rebooted**: The device has been rebooted.  
✔ **Backend Running**: `sudo systemctl status smart-ad-backend.service` shows "active (running)".  
✔ **Kiosk Running**: The display screen is on and showing content (or the "No active playlist" message). `sudo systemctl status smart-ad-kiosk.service` shows "active (running)".  
✔ **Admin Login Works**: You can access `https://<IP>/admin` and log in.  
✔ **Playlist Saved**: You can create a new playlist, add media, set a schedule, and save it.  
✔ **Content Playing**: The kiosk display correctly plays the content from your active playlist.  
✔ **Instant Refresh Works**: Clicking "Force Refresh All Displays" on the dashboard causes the kiosk screen to immediately reload its content.  
✔ **Offline Playback Tested**: Disconnecting the device from the network does not interrupt playback.

## 10. Troubleshooting

*   **"Connection Refused" / Can't access `https://<IP>`**:
    *   **Fix**: Check Nginx status: `sudo systemctl status nginx`. Test its configuration: `sudo nginx -t`. Check firewall rules (`sudo ufw status`).
*   **Kiosk shows a privacy error / "This connection is not private"**:
    *   **Cause**: This is expected behavior with the self-signed certificate.
    *   **Fix**: On the kiosk itself, you may need to manually accept the certificate once. In Chromium, you can sometimes type `thisisunsafe` to proceed.
*   **Backend or Kiosk service not running**:
    *   **Fix**: Check the service status with `sudo systemctl status <service-name>`.
    *   View detailed logs with `sudo journalctl -u <service-name> -f`. This will usually reveal the error (e.g., incorrect database password, a bug in a script).
*   **Media not appearing on kiosk**:
    *   **Fix**:
        1.  Ensure the media is in a playlist.
        2.  Ensure that the playlist is **enabled** and has a schedule that matches the current time, OR is marked as the **default** playlist.
        3.  Check the backend logs (`journalctl -u smart-ad-backend.service`) for any errors during the playlist lookup.
