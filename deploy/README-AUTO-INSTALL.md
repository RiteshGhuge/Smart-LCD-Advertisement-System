# Smart Ad System - Auto-Deployment (deploy/README-AUTO-INSTALL.md)

This document provides instructions for a **zero-touch installation** of the Smart Ad System on a Raspberry Pi. By following these steps, you can get a fully configured and running digital signage system with a single command.

---

## 🚀 One-Command Installation

This script is designed to take a fresh Raspberry Pi OS (or compatible Debian/Ubuntu) installation and set up the entire Smart Ad System.

**Installation Flow:**

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/your-repo/smart-ad-system.git # Replace with your actual repository URL
    cd smart-ad-system
    ```
2.  **Make Install Script Executable**:
    ```bash
    chmod +x install.sh
    ```
3.  **Run the Installer**:
    ```bash
    sudo ./install.sh
    ```
    The script will prompt you for PostgreSQL database credentials and an initial Admin Dashboard username/password.
4.  **Reboot**:
    ```bash
    sudo reboot
    ```

**After Reboot:**

*   The Backend (FastAPI) will be running and accessible on port `8000`.
*   PostgreSQL will be running and configured.
*   The Display Frontend will be served by Nginx on port `80`.
*   Chromium will launch in kiosk mode, displaying your ads.
*   The Admin Dashboard will be ready for access from another device.

---

## 💻 Supported Systems

This auto-deployment script is primarily tested and optimized for:

*   **Raspberry Pi OS (64-bit)**
*   **Ubuntu (Desktop/Server) on Debian-based systems**

While it may work on other Debian-based distributions, full compatibility is not guaranteed.

---

## ⚙️ What the Install Script Does

The `install.sh` script automates the following tasks:

*   **System Update**: Updates all system packages to their latest versions.
*   **Dependency Installation**: Installs necessary system packages including:
    *   `Python3` and `python3-venv`
    *   `Node.js` and `npm` (ensuring Node.js 18+ is installed)
    *   `PostgreSQL` database server
    *   `Chromium browser` for kiosk mode
    *   `ffmpeg` for media processing (if needed by your media)
    *   `curl`, `wget`, `expect`, `nginx`
*   **Directory Setup**: Creates essential directories like `backend/media/{videos,images}` and `backend/logs`.
*   **Environment Configuration**:
    *   Copies `.env.example` to `.env` files in the backend, frontend, and admin dashboard directories.
    *   Generates a secure `JWT_SECRET_KEY`.
    *   Prompts the user for PostgreSQL credentials and initial Admin Dashboard credentials.
    *   Configures `DATABASE_URL`, `BACKEND_URL`, and `VITE_API_BASE_URL` based on the Pi's IP address and user input.
*   **Database Setup**:
    *   Creates the specified PostgreSQL user and database if they don't already exist.
*   **Backend Setup**:
    *   Creates a Python virtual environment.
    *   Installs all Python dependencies from `requirements.txt`.
    *   Uses `expect` to automate the creation of the first admin user (username and password provided by the user).
*   **Frontend Setup**:
    *   Installs Node.js dependencies for both the Display Frontend and Admin Dashboard.
    *   Runs `npm audit fix --force` to address known vulnerabilities.
    *   Builds both frontend applications into optimized `dist` folders.
*   **Nginx Configuration**:
    *   Configures Nginx to serve the built Display Frontend on port 80.
    *   Sets up Nginx to proxy API and WebSocket requests to the backend (port 8000).
*   **Systemd Services**:
    *   Deploys `smart-ad-backend.service` to manage the FastAPI backend.
    *   Deploys `smart-ad-kiosk.service` to manage the Chromium kiosk.
    *   Configures both services to auto-start on boot and restart automatically on failure, ensuring high availability.
    *   Sets up `EnvironmentFile` (`/etc/default/smart-ad-system`) for secure environment variable management for systemd services.

---

## 🔄 How to Re-run Safely (Idempotency)

The `install.sh` script is designed to be **idempotent**, meaning you can run it multiple times without causing issues.

*   Existing packages will be skipped.
*   Existing PostgreSQL users/databases will not be re-created.
*   Existing environment files (`.env`) will be updated (not overwritten from scratch), preserving existing manual changes (except for `JWT_SECRET_KEY` which is set once, and `DATABASE_URL` related fields).
*   Dependencies will be updated if newer versions are available.
*   Systemd services will be re-copied and re-enabled.

If you wish to reconfigure database or admin user credentials, you will need to manually delete the PostgreSQL user/database or re-run `python create_admin.py` in the backend directory.

---

## 🗑️ How to Uninstall

To completely remove the Smart Ad System and all its components:

1.  **Stop and Disable Systemd Services**:
    ```bash
    sudo systemctl stop smart-ad-backend.service
    sudo systemctl disable smart-ad-backend.service
    sudo rm /etc/systemd/system/smart-ad-backend.service

    sudo systemctl stop smart-ad-kiosk.service
    sudo systemctl disable smart-ad-kiosk.service
    sudo rm /etc/systemd/system/smart-ad-kiosk.service

    sudo systemctl daemon-reload
    ```
2.  **Remove Nginx Configuration**:
    ```bash
    sudo rm /etc/nginx/sites-available/smart-ad-frontend
    sudo rm /etc/nginx/sites-enabled/smart-ad-frontend
    sudo systemctl reload nginx
    # If Nginx is no longer needed: sudo apt remove --purge nginx -y
    ```
3.  **Remove Project Files**:
    ```bash
    rm -rf ~/smart-ad-system # BE CAREFUL: This deletes the entire project directory!
    ```
4.  **Remove PostgreSQL Database & User**:
    ```bash
    sudo -u postgres psql
    DROP DATABASE IF EXISTS smart_ad_db; # Use the database name you chose
    DROP USER IF EXISTS smart_ad_user;   # Use the username you chose
    \q
    ```
5.  **Remove Global Environment File**:
    ```bash
    sudo rm /etc/default/smart-ad-system
    ```
6.  **Optional: Remove other packages**: `sudo apt remove --purge python3-venv nodejs npm postgresql chromium-browser ffmpeg expect -y`

---

## 🚨 Troubleshooting Failed Installation

*   **"Permission denied" or "Please run with sudo"**: Ensure you are running `sudo ./install.sh`.
*   **"Package X not found"**: Check your internet connection. If on a non-Raspberry Pi OS system, ensure `apt` repositories are correctly configured.
*   **PostgreSQL errors**:
    *   Ensure PostgreSQL service is running: `sudo systemctl status postgresql`.
    *   Verify the DB username and password entered during installation are correct.
*   **Admin user creation issues**: Check Python environment and `create_admin.py` script for errors.
*   **Node.js/npm errors**: Ensure Node.js 18+ was successfully installed. Clear npm cache: `npm cache clean --force`.
*   **Nginx errors**:
    *   Check `sudo nginx -t` for configuration syntax errors.
    *   View Nginx logs: `sudo tail -f /var/log/nginx/error.log`.
*   **Systemd Service Fails to Start**:
    *   Check service status: `sudo systemctl status smart-ad-backend.service` or `sudo systemctl status smart-ad-kiosk.service`.
    *   View logs: `sudo journalctl -u smart-ad-backend.service -f` or `sudo journalctl -u smart-ad-kiosk.service -f`.
    *   Verify `WorkingDirectory` and `ExecStart` paths in the `.service` files.
    *   For `smart-ad-kiosk.service`, ensure the `DISPLAY` environment variable is correctly set for your graphical environment.
*   **Chromium Kiosk not launching**:
    *   Check `kiosk-launch.sh` for executability and errors.
    *   Ensure the `KIOSK_URL` in the `smart-ad-kiosk.service` points to a working frontend served by Nginx.
    *   Check X server logs for graphical errors.

---
