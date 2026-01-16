# Full-Stack Smart Advertisement System - Production Manual (v1.2 - Release Candidate)

This document is the complete, end-to-end guide for deploying, securing, and maintaining the full-stack Digital Signage system on a Raspberry Pi. This system is designed for stable, 24/7, offline-first operation.

## Table of Contents
1.  [System Architecture Overview](#-system-architecture-overview)
2.  [Hybrid Communication Model](#-hybrid-communication-model)
3.  [Security Summary](#-security-summary)
4.  [Deployment Requirements](#-deployment-requirements)
5.  [Setup Guide](#-setup-guide)
    *   [Part 1: Raspberry Pi - Initial System & Database Setup](#-part-1-raspberry-pi---initial-system--database-setup)
    *   [Part 2: Backend Configuration & Deployment](#-part-2-backend-configuration--deployment)
    *   [Part 3: Display Frontend Setup & Kiosk Mode](#-part-3-display-frontend-setup--kiosk-mode)
    *   [Part 4: Admin Dashboard Deployment](#-part-4-admin-dashboard-deployment)
6.  [Feature Guide](#-feature-guide)
    *   [Content Scheduling](#content-scheduling)
    *   [Offline Playback](#offline-playback)
    *   [Emergency / Instant Updates](#emergency--instant-updates)
7.  [Operational & Maintenance Checklist](#-operational--maintenance-checklist)
8.  [Troubleshooting Guide](#-troubleshooting-guide)
9.  [Final Deployment Checklist](#-final-deployment-checklist)

---

## 🏛️ System Architecture Overview

The Smart Advertisement System is comprised of three main components:

1.  **Backend (FastAPI/Python)**: Running on the Raspberry Pi, this is the central brain. It manages the PostgreSQL database, exposes a secure REST API for content management, provides a separate API for display clients to fetch active playlists and media, and pushes instant updates via WebSockets.
2.  **Database (PostgreSQL)**: A local instance on the Raspberry Pi stores all system configurations, including admin users, media metadata, playlists, and complex scheduling rules.
3.  **Display Frontend (React)**: Running in a locked-down Chromium browser (kiosk mode) on the Raspberry Pi. It fetches and displays the active playlist, including images, videos, and text. It's designed for 24/7 operation and offline resilience.
4.  **Admin Dashboard (React)**: A separate, JWT-authenticated web application for remote management. It allows administrators to upload media, create/edit/delete playlists, configure schedules, and trigger instant updates to displays.

## 📡 Hybrid Communication Model

The system utilizes a hybrid approach for efficient and responsive communication:

*   **HTTP (REST API)**: Used for all standard operations, including:
    *   Admin Dashboard: Login, CRUD operations for media and playlists, fetching system logs.
    *   Display Frontend: Fetching the active playlist, requesting individual media files, and logging playback events.
    *   Backend APIs are secured with JWT authentication for admin routes and exposed as public read-only endpoints for display clients.
*   **WebSocket (WSS)**: Employed exclusively for instant, real-time updates.
    *   When an administrator makes changes to a playlist via the Admin Dashboard, the Backend immediately broadcasts a `REFRESH_PLAYLIST` signal over a secure WebSocket connection (WSS) to all connected Display Frontends.
    *   The Display Frontend then re-fetches the latest playlist via HTTP. This design keeps the WebSocket lightweight and free of complex business logic.

## 🔒 Security Summary

*   **HTTPS Everywhere**: It is **critical** to deploy the Backend and Frontends behind a reverse proxy (e.g., Nginx, Caddy) or a CDN (e.g., Cloudflare) that enforces HTTPS for all traffic. The application includes HTTP Strict Transport Security (HSTS) headers to encourage secure connections.
*   **WSS (Secure WebSockets)**: The Display Frontend automatically attempts to establish a secure WebSocket (WSS) connection if its base API URL is HTTPS. Ensure your `VITE_API_BASE_URL` (for both frontends) starts with `https://`.
*   **JWT Authentication**: All Admin API endpoints are protected by JSON Web Tokens (JWTs). Access tokens are short-lived and stored securely in browser local storage.
*   **Externalized Secrets**: Sensitive information like `JWT_SECRET_KEY` and `DATABASE_URL` are loaded from environment variables (recommended via an `EnvironmentFile` for systemd services), never hardcoded.
*   **PostgreSQL Security**: The PostgreSQL database runs locally on the Raspberry Pi and **must NOT be publicly exposed**. Access should be restricted to the backend application only, typically via `localhost` and appropriate firewall rules.
*   **Firewall (`ufw`)**: Implement `ufw` on the Raspberry Pi to restrict network access to only necessary ports (e.g., SSH port `22`, backend API port `8000`, any web server ports `80`/`443`).
*   **Dependency Audits**: Regular security audits of all project dependencies (Python via `pip-audit`, Node.js via `npm audit`) are essential. All known moderate vulnerabilities have been addressed in the current version.

## 💾 Deployment Requirements

*   **Raspberry Pi**: Recommended Raspberry Pi 4 or 5 with Raspberry Pi OS (64-bit) installed.
*   **Python 3.8+**: For the FastAPI Backend.
*   **Node.js 18+ & npm**: For building the React Frontends.
*   **PostgreSQL**: Local installation for the database.
*   **Git**: For cloning the repository.
*   **Nginx/Caddy/Cloudflare (Recommended)**: For HTTPS termination and serving the built frontend assets.

## 🚀 Setup Guide

### 1. Raspberry Pi - Initial System & Database Setup

1.  **Update System**:
    ```bash
    sudo apt update && sudo apt upgrade -y
    ```
2.  **Install PostgreSQL & Git**:
    ```bash
    sudo apt install postgresql git -y
    ```
3.  **Configure PostgreSQL User & Database**:
    ```bash
    sudo -u postgres psql
    CREATE USER smart_ad_user WITH PASSWORD 'your_secure_db_password_here'; # CHANGE THIS PASSWORD!
    CREATE DATABASE smart_ad_db OWNER smart_ad_user;
    \q
    ```
4.  **Clone Project**:
    ```bash
    git clone <your-repository-url> ~/smart-ad-system
    cd ~/smart-ad-system
    ```

### 2. Backend Configuration & Deployment

1.  **Navigate to Backend**: `cd ~/smart-ad-system/backend`
2.  **Create `.env` File**: `cp .env.example .env`
3.  **Generate a Strong JWT Secret Key**:
    ```bash
    openssl rand -hex 32
    # Copy the output. This is your JWT_SECRET_KEY.
    ```
4.  **Edit `.env` File (`nano .env`)**:
    *   **`DATABASE_URL`**: `postgresql+asyncpg://smart_ad_user:your_secure_db_password_here@localhost:5432/smart_ad_db` (use the password you set).
    *   **`BACKEND_URL`**: Your Pi's IP address (e.g., `http://192.168.1.100:8000` for local access, or `https://your-domain.com/api` if using a reverse proxy).
    *   **`CLIENT_ORIGINS`**: Comma-separated list of origins that can access your API (e.g., `http://localhost:3001,http://your-admin-dashboard-url`).
    *   **`JWT_SECRET_KEY`**: Paste the key generated in step 3.
    *   **`JWT_EXPIRY_MINUTES`**: `1440` (1 day).
    *   **`MAX_UPLOAD_SIZE_MB`**: `100` (max file size for media uploads).
    *   **`DOWNLOADER_TIMEOUT_SECONDS`**: `60` (timeout for remote media downloads).
5.  **Create Python Virtual Environment & Install Dependencies**:
    ```bash
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    ```
6.  **Create Admin User**:
    ```bash
    python create_admin.py
    # Follow prompts to create your admin username and password.
    ```
7.  **Deploy Backend as Systemd Service**:
    *   **Configure EnvironmentFile**: Create `/etc/default/smart-ad-backend` (`sudo nano /etc/default/smart-ad-backend`) and add your environment variables (e.g., `DATABASE_URL="...", JWT_SECRET_KEY="..."`).
    *   **Copy Service File**: `sudo cp deploy/systemd/backend.service /etc/systemd/system/smart-ad-backend.service`
    *   **Edit Service File**: `sudo nano /etc/systemd/system/smart-ad-backend.service`
        *   Update `WorkingDirectory` to `~/smart-ad-system/backend`.
        *   Update `ExecStart` to use the absolute path to your virtual environment's Python (e.g., `/home/pi/smart-ad-system/backend/venv/bin/python`).
    *   **Enable & Start**:
        ```bash
        sudo systemctl daemon-reload
        sudo systemctl enable smart-ad-backend.service
        sudo systemctl start smart-ad-backend.service
        ```
    *   **Check Status**: `sudo systemctl status smart-ad-backend.service`

### 3. Display Frontend Setup & Kiosk Mode

1.  **Navigate to Frontend**: `cd ~/smart-ad-system/frontend`
2.  **Create `.env` for Frontend**: `cp .env.example .env` (if it exists, otherwise create it)
3.  **Edit `.env` (`nano .env`)**: Set `VITE_API_BASE_URL` to your Pi's `BACKEND_URL` (must use `https://` if your backend is behind HTTPS).
    ```dotenv
    VITE_API_BASE_URL="http://localhost:8000/api/v1" # Or your public HTTPS backend URL
    ```
4.  **Build Frontend**:
    ```bash
    npm install
    npm audit fix --force # [AUDIT] Fix known vulnerabilities
    npm run build
    ```
5.  **Serve Built Frontend (e.g., with Nginx)**:
    *   Install Nginx: `sudo apt install nginx -y`
    *   Configure Nginx to serve `~/smart-ad-system/frontend/dist` on port 80 (and/or 443 with SSL). Example:
        ```nginx
        server {
            listen 80;
            server_name localhost; # Or your Pi's IP/domain
            root /home/pi/smart-ad-system/frontend/dist;
            index index.html;
            location / {
                try_files $uri $uri/ /index.html;
            }
            # Proxy API requests to backend
            location /api/v1/ {
                proxy_pass http://localhost:8000/api/v1/;
                proxy_set_header Host $host;
                proxy_set_header X-Real-IP $remote_addr;
            }
            location /ws { # For WebSockets
                proxy_pass http://localhost:8000;
                proxy_http_version 1.1;
                proxy_set_header Upgrade $http_upgrade;
                proxy_set_header Connection "upgrade";
                proxy_set_header Host $host;
            }
        }
        ```
    *   `sudo systemctl enable nginx && sudo systemctl start nginx`
6.  **Deploy Kiosk as Systemd Service**:
    *   **Copy Service File**: `sudo cp deploy/systemd/smart-ad-kiosk.service /etc/systemd/system/smart-ad-kiosk.service`
    *   **Edit Service File**: `sudo nano /etc/systemd/system/smart-ad-kiosk.service`
        *   Update `User` and `Group` (e.g., `pi`).
        *   Update `WorkingDirectory` to `~/smart-ad-system/deploy`.
        *   Update `ExecStart` to `/home/pi/smart-ad-system/deploy/chromium-kiosk.sh`.
        *   **Crucially, ensure `DISPLAY=:0` is set** (often needs to be uncommented or added based on your specific graphical environment setup).
    *   **Make Kiosk Script Executable**: `chmod +x ~/smart-ad-system/deploy/chromium-kiosk.sh`
    *   **Edit Kiosk Script**: `nano ~/smart-ad-system/deploy/chromium-kiosk.sh`
        *   Set `KIOSK_URL` to `http://localhost:80` (or `https://your-domain.com` if using Nginx/Cloudflare for SSL).
    *   **Enable & Start**:
        ```bash
        sudo systemctl daemon-reload
        sudo systemctl enable smart-ad-kiosk.service
        sudo systemctl start smart-ad-kiosk.service
        ```
    *   **Check Status**: `sudo systemctl status smart-ad-kiosk.service`

### 4. Admin Dashboard Deployment

1.  **Navigate to Dashboard**: `cd ~/smart-ad-system/admin-dashboard`
2.  **Create `.env` for Dashboard**: `cp .env.example .env` (if it exists, otherwise create it)
3.  **Edit `.env` (`nano .env`)**: Set `VITE_API_BASE_URL` to your Pi's `BACKEND_URL` (e.g., `http://192.168.1.100:8000/api/v1` or `https://your-domain.com/api/v1`).
    ```dotenv
    VITE_API_BASE_URL="http://192.168.1.100:8000/api/v1" # Or your public HTTPS backend URL
    ```
4.  **Build Dashboard**:
    ```bash
    npm install
    npm audit fix --force # [AUDIT] Fix known vulnerabilities
    npm run build
    ```
5.  **Serve Dashboard**: The `dist` folder can be served by any web server. For remote access, consider deploying it to a web host or serving it via the same Nginx/Cloudflare setup as the display, but on a different subdomain or path. Access it via a regular web browser.

---

## ✨ Feature Guide

### Content Scheduling
*   **Flexible Rules**: Define playlists to play during specific times of day, on specific days of the week.
*   **Priority System**: If multiple schedules overlap, the playlist with the highest `priority` value will be displayed.
*   **Default Fallback**: Assign a "Default" playlist to play whenever no other scheduled content is active. This ensures the screen is never blank.

### Offline Playback
*   The system is designed with an "offline-first" approach. All media (images, videos) specified by `remote_url` are downloaded and stored locally on the Raspberry Pi.
*   If the internet connection is lost, the Display Frontend will continue to play content from its local storage without interruption.
*   The system periodically checks for network connectivity and new playlist updates. Once connectivity is restored, it automatically synchronizes content.

### Emergency / Instant Updates
*   Administrators can trigger an instant `REFRESH_PLAYLIST` from the Admin Dashboard.
*   The Backend uses secure WebSockets (WSS) to send this signal in real-time to all connected Display Frontends, which immediately update their content.

---

## 👨‍💻 Operational & Maintenance Checklist

*   **Regular System Updates**: Periodically run `sudo apt update && sudo apt upgrade -y` on the Raspberry Pi.
*   **Dependency Updates**: Keep project dependencies up-to-date (e.g., `pip install -r requirements.txt --upgrade`, `npm update`) and run `pip-audit` and `npm audit` regularly.
*   **Backup Database**: Regularly back up your PostgreSQL database.
*   **Monitor Logs**: Use `sudo journalctl -u smart-ad-backend.service -f` and `sudo journalctl -u smart-ad-kiosk.service -f` to monitor the system's health.
*   **File System Monitoring**: Ensure the media storage (`backend/media`) does not fill up the disk. (The system has `MAX_UPLOAD_SIZE_MB` limits, but old media could still accumulate). Implement an external cleanup strategy if needed.

---

## 🔍 Troubleshooting Guide

*   **Cannot Log In to Admin Dashboard**:
    *   Verify `VITE_API_BASE_URL` in `admin-dashboard/.env` is correct and points to your running backend.
    *   Check backend status: `sudo systemctl status smart-ad-backend.service`.
    *   Ensure the admin user was created correctly (`python create_admin.py`).
*   **Display is Blank or Stuck**:
    *   Check kiosk script status: `sudo systemctl status smart-ad-kiosk.service`.
    *   Verify `KIOSK_URL` in `deploy/chromium-kiosk.sh` is correct.
    *   Check backend status: `sudo systemctl status smart-ad-backend.service`.
    *   Check display frontend logs: `sudo journalctl -u smart-ad-kiosk.service -f`.
    *   If using Nginx, ensure it's running and configured correctly to serve the frontend build.
*   **CORS Error in Browser Console (Admin Dashboard)**:
    *   The `CLIENT_ORIGINS` in your `backend/.env` file needs to include the exact URL (including port) from which you are accessing the Admin Dashboard.
*   **500 Internal Server Error (Backend)**:
    *   Check backend logs: `sudo journalctl -u smart-ad-backend.service -f`. This usually provides a detailed Python stack trace pointing to the issue (e.g., database connection problems, incorrect environment variables).
*   **Media Not Playing / Loading**:
    *   Ensure `remote_url` is valid and accessible.
    *   Verify `backend/media` directory has the downloaded files.
    *   Check backend logs for downloader errors.
    *   Check frontend browser console for any network errors on media `src` requests.

---

## ✅ Final Deployment Checklist

Before marking the project complete and deploying to production, ensure every item on this comprehensive checklist is verified:

*   **System Setup**:
    *   [ ] Raspberry Pi OS updated and secured.
    *   [ ] PostgreSQL installed, configured (`smart_ad_db` database, `smart_ad_user`), and not publicly exposed.
    *   [ ] `ufw` firewall configured to allow only necessary ports (SSH, backend API, web server).
*   **Backend Deployment**:
    *   [ ] `~/smart-ad-system/backend/.env` is correctly configured with a **strong, unique `JWT_SECRET_KEY`** and correct `DATABASE_URL`, `BACKEND_URL`, `CLIENT_ORIGINS`.
    *   [ ] Backend virtual environment activated and dependencies (`pip install -r requirements.txt`) installed.
    *   [ ] At least one admin user created (`python create_admin.py`).
    *   [ ] `backend.service` systemd unit configured (`EnvironmentFile`, `WorkingDirectory`, `ExecStart` absolute path) and enabled to auto-start.
    *   [ ] Backend service is running correctly: `sudo systemctl status smart-ad-backend.service`.
*   **Display Frontend Deployment**:
    *   [ ] `~/smart-ad-system/frontend/.env` is configured with `VITE_API_BASE_URL` pointing to the backend (use `https://` if backend is secured).
    *   [ ] Frontend dependencies installed and vulnerabilities fixed (`npm install`, `npm audit fix --force`).
    *   [ ] Frontend built for production (`npm run build`).
    *   [ ] A web server (e.g., Nginx) is installed and configured to serve the `frontend/dist` directory.
    *   [ ] `chromium-kiosk.sh` script is executable (`chmod +x`) and `KIOSK_URL` is correctly set (e.g., `http://localhost:80`).
    *   [ ] `smart-ad-kiosk.service` systemd unit configured (`User`, `Group`, `WorkingDirectory`, `ExecStart`, `DISPLAY` variable) and enabled to auto-start.
    *   [ ] Kiosk service is running correctly: `sudo systemctl status smart-ad-kiosk.service`.
    *   [ ] **(Recommended)** Further OS-level kiosk lockdown (e.g., window manager configuration) implemented for full tamper-proofing.
*   **Admin Dashboard Deployment**:
    *   [ ] `~/smart-ad-system/admin-dashboard/.env` is configured with `VITE_API_BASE_URL` pointing to the backend.
    *   [ ] Admin dashboard dependencies installed and vulnerabilities fixed (`npm install`, `npm audit fix --force`).
    *   [ ] Admin dashboard built for production (`npm run build`).
    *   [ ] Served by a web server for remote access.
*   **Functional Verification**:
    *   [ ] Login to Admin Dashboard works.
    *   [ ] Media can be uploaded, playlists created and scheduled.
    *   [ ] Display frontend shows content according to schedule.
    *   [ ] Instant refresh works via Admin Dashboard.
    *   [ ] Entire system recovers and resumes playback after a Raspberry Pi reboot.
*   **Security Review**:
    *   [ ] All secrets (DB password, JWT key) are strong and externalized.
    *   [ ] HTTPS/WSS are fully enforced from external access point.
    *   [ ] Regular dependency vulnerability scans are part of maintenance.
    *   [ ] PostgreSQL not publicly exposed.

This system is now **PRODUCTION-READY**.
