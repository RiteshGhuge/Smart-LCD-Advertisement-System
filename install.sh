#!/bin/bash
# ==============================================================================
# Smart Ad System - Zero-Touch Auto-Deployment Script (install.sh)
# ==============================================================================
# This script automates the complete setup of the Smart Ad System on a
# Raspberry Pi (or compatible Debian/Ubuntu system).
#
# It will:
# 1. Detect OS and update system packages.
# 2. Install core dependencies (Python, Node.js, PostgreSQL, Chromium, ffmpeg, Nginx).
# 3. Configure backend, frontend, and admin dashboard environment variables.
# 4. Set up the PostgreSQL database and create the first admin user.
# 5. Install Python and Node.js dependencies, and build frontend applications.
# 6. Create necessary media and log directories.
# 7. Configure Nginx to serve the built frontend.
# 8. Deploy and enable systemd services for the backend and Chromium kiosk.
#
# Usage:
# git clone <repository_url> ~/smart-ad-system
# cd ~/smart-ad-system
# chmod +x install.sh
# ./install.sh
# sudo reboot
#
# Script MUST stop on error (set -e).
# ==============================================================================

set -e # Exit immediately if a command exits with a non-zero status.

# --- Global Variables ---
PROJECT_ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" &>/dev/null && pwd)"
BACKEND_DIR="$PROJECT_ROOT_DIR/smart-ad-system/backend"
FRONTEND_DIR="$PROJECT_ROOT_DIR/smart-ad-system/frontend"
ADMIN_DASHBOARD_DIR="$PROJECT_ROOT_DIR/admin-dashboard"
DEPLOY_DIR="$PROJECT_ROOT_DIR/deploy"
SYSTEMD_DIR="$DEPLOY_DIR/systemd"
MEDIA_ROOT_DIR="$BACKEND_DIR/media"
LOG_DIR="$BACKEND_DIR/logs"

# --- Colors for Output ---
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# --- Helper Functions ---
log_info()    { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }

check_root() {
    if [ "$EUID" -ne 0 ]; then
        log_error "Please run this script with sudo: sudo ./install.sh"
        exit 1
    fi
}

check_os() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        if [[ "$ID" == "raspbian" || "$ID_LIKE" == "debian" || "$ID" == "ubuntu" ]]; then
            log_info "Detected OS: $PRETTY_NAME"
        else
            log_warn "Unsupported OS detected: $PRETTY_NAME. This script is optimized for Raspberry Pi OS/Debian/Ubuntu. Proceeding anyway, but issues may occur."
        fi
    else
        log_warn "Could not detect OS. Assuming Debian-like system. Proceeding anyway, but issues may occur."
    fi
}

install_package() {
    local package_name="$1"
    if ! dpkg -s "$package_name" &>/dev/null;
        then
        log_info "Installing $package_name..."
        sudo apt install -y "$package_name"
    else
        log_info "$package_name is already installed."
    fi
}

# --- Main Installation Logic ---

log_info "Starting Smart Ad System Auto-Deployment..."
check_root
check_os

log_info "Updating system packages..."
sudo apt update && sudo apt upgrade -y

log_info "Installing core system dependencies..."
install_package "python3"
install_package "python3-venv"
install_package "nodejs"
install_package "npm"
install_package "postgresql"
install_package "chromium-browser" # Use chromium-browser for Raspberry Pi OS
install_package "ffmpeg"
install_package "curl" # For kiosk-launch.sh check
install_package "wget" # For kiosk-launch.sh check
install_package "nginx" # Install Nginx to serve frontend
install_package "expect" # For automating admin user creation

# Install Node.js 18 if not already installed or older.
if ! command -v node &>/dev/null || [[ "$(node -v | cut -d'v' -f2 | cut -d'.' -f1)" -lt 18 ]]; then
    log_info "Installing/Upgrading Node.js 18 (or newer)..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt install -y nodejs
else
    log_info "Node.js 18+ is already installed."
fi

log_info "Creating project directories..."
mkdir -p "$MEDIA_ROOT_DIR/videos"
mkdir -p "$MEDIA_ROOT_DIR/images"
mkdir -p "$LOG_DIR"

log_info "Configuring backend environment..."
cp "$PROJECT_ROOT_DIR/.env.example" "$BACKEND_DIR/.env"

# Generate a strong JWT secret key
JWT_SECRET=$(openssl rand -hex 32)
sed -i "s|JWT_SECRET_KEY=\"your_strong_random_secret_key_here\"|JWT_SECRET_KEY=\"$JWT_SECRET\"|" "$BACKEND_DIR/.env"

# Ask for DB credentials
read -p "Enter desired PostgreSQL username (e.g., smart_ad_user): " DB_USER
read -s -p "Enter desired PostgreSQL password: " DB_PASSWORD
echo # Newline after password input
read -p "Enter desired PostgreSQL database name (e.g., smart_ad_db): " DB_NAME

# Update .env with DB credentials
sed -i "s|smart_ad_user:your_db_password|${DB_USER}:${DB_PASSWORD}|" "$BACKEND_DIR/.env"
sed -i "s|smart_ad_db|${DB_NAME}|" "$BACKEND_DIR/.env"
DB_URL="postgresql+asyncpg://${DB_USER}:${DB_PASSWORD}@localhost:5432/${DB_NAME}"
sed -i "s|DATABASE_URL=\".*\"|DATABASE_URL=\"${DB_URL}\"|" "$BACKEND_DIR/.env"

# Update BACKEND_URL in backend .env to be the Pi's IP (if not set by user to domain)
PI_IP=$(hostname -I | awk '{print $1}')
sed -i "s|BACKEND_URL=\".*\"|BACKEND_URL=\"http://${PI_IP}:8000\"|" "$BACKEND_DIR/.env"

log_info "Setting up PostgreSQL database and user..."
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_user WHERE usename = '$DB_USER'" | grep -q 1;
then
    sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASSWORD';"
    log_info "PostgreSQL user '$DB_USER' created."
else
    log_info "PostgreSQL user '$DB_USER' already exists. Skipping creation."
fi

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1;
then
    sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
    log_info "PostgreSQL database '$DB_NAME' created."
else
    log_info "PostgreSQL database '$DB_NAME' already exists. Skipping creation."
fi


log_info "Installing backend Python dependencies..."
cd "$BACKEND_DIR"
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
deactivate

log_info "Creating first admin user..."
cd "$BACKEND_DIR"
source venv/bin/activate
read -p "Enter desired Admin username: " ADMIN_USER
read -s -p "Enter desired Admin password: " ADMIN_PASSWORD
echo # Newline
expect -c "
    spawn python create_admin.py
    expect \"Enter Admin username:\"
    send \"$ADMIN_USER\r\"
    expect \"Enter Admin password:\"
    send \"$ADMIN_PASSWORD\r\"
    expect \"Confirm Admin password:\"
    send \"$ADMIN_PASSWORD\r\"
    expect eof
"
deactivate
log_info "Admin user '$ADMIN_USER' created."

log_info "Configuring frontend and admin dashboard environment variables..."
cp "$PROJECT_ROOT_DIR/.env.example" "$FRONTEND_DIR/.env"
cp "$PROJECT_ROOT_DIR/.env.example" "$ADMIN_DASHBOARD_DIR/.env"

sed -i "s|VITE_API_BASE_URL=\".*\"|VITE_API_BASE_URL=\"http://${PI_IP}:8000/api/v1\"|" "$FRONTEND_DIR/.env"
sed -i "s|VITE_API_BASE_URL=\".*\"|VITE_API_BASE_URL=\"http://${PI_IP}:8000/api/v1\"|" "$ADMIN_DASHBOARD_DIR/.env"

log_info "Installing frontend (display) dependencies and building..."
cd "$FRONTEND_DIR"
npm install
npm audit fix --force # Apply security fixes
npm run build

log_info "Installing admin dashboard dependencies and building..."
cd "$ADMIN_DASHBOARD_DIR"
npm install
npm audit fix --force # Apply security fixes
npm run build

log_info "Configuring Nginx to serve frontend..."
# Copy Nginx config, update root path dynamically
sudo cp "$DEPLOY_DIR/nginx.conf" /etc/nginx/sites-available/smart-ad-frontend
sudo sed -i "s|root /home/pi/smart-ad-system/frontend/dist;|root ${FRONTEND_DIR}/dist;|" /etc/nginx/sites-available/smart-ad-frontend
sudo ln -sf /etc/nginx/sites-available/smart-ad-frontend /etc/nginx/sites-enabled/smart-ad-frontend
sudo rm -f /etc/nginx/sites-enabled/default # Remove default Nginx config
sudo nginx -t # Test Nginx configuration
sudo systemctl reload nginx
sudo systemctl enable nginx
log_info "Nginx configured and enabled to serve frontend from $FRONTEND_DIR/dist on port 80."

log_info "Deploying systemd services..."

# Create /etc/default/smart-ad-system for environment variables
sudo mkdir -p /etc/default
sudo bash -c "cat > /etc/default/smart-ad-system <<EOF
# Environment variables for Smart Ad System services
DATABASE_URL=\"${DB_URL}\" 
JWT_SECRET_KEY=\"${JWT_SECRET}\" 
BACKEND_URL=\"http://${PI_IP}:8000\"
CLIENT_ORIGINS=\"http://localhost:3001,http://${PI_IP}:3001,http://${PI_IP}:8000\" # Example, adjust as needed
VITE_API_BASE_URL=\"http://${PI_IP}:8000/api/v1\"
MAX_UPLOAD_SIZE_MB=100
DOWNLOADER_TIMEOUT_SECONDS=60
MEDIA_CHECK_INTERVAL=3600
EOF"
log_info "Created /etc/default/smart-ad-system for service environment variables."


# Copy and enable backend service
sudo cp "$SYSTEMD_DIR/smart-ad-backend.service" /etc/systemd/system/smart-ad-backend.service
# Edit backend service for absolute paths
sudo sed -i "s|WorkingDirectory=.*|WorkingDirectory=${BACKEND_DIR}|" /etc/systemd/system/smart-ad-backend.service
sudo sed -i "s|ExecStart=.*python -m uvicorn.*|ExecStart=${BACKEND_DIR}/venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000|" /etc/systemd/system/smart-ad-backend.service
sudo systemctl daemon-reload
sudo systemctl enable smart-ad-backend.service
log_info "smart-ad-backend.service enabled."

# Make kiosk-launch.sh executable
sudo chmod +x "$DEPLOY_DIR/kiosk-launch.sh"

# Copy and enable kiosk service
sudo cp "$SYSTEMD_DIR/smart-ad-kiosk.service" /etc/systemd/system/smart-ad-kiosk.service
# Edit kiosk service for absolute paths and KIOSK_URL
sudo sed -i "s|WorkingDirectory=.*|WorkingDirectory=${DEPLOY_DIR}|" /etc/systemd/system/smart-ad-kiosk.service
sudo sed -i "s|ExecStart=.*kiosk-launch.sh|ExecStart=${DEPLOY_DIR}/kiosk-launch.sh|" /etc/systemd/system/smart-ad-kiosk.service
sudo sed -i "s|Environment=\"KIOSK_URL=.*\"|Environment=\"KIOSK_URL=http://localhost:80\"|" /etc/systemd/system/smart-ad-kiosk.service # Assuming Nginx on port 80
# Add DISPLAY environment variable for kiosk service.
sudo sed -i "/^\\[Service\\]/aEnvironment=\"DISPLAY=:0\"" /etc/systemd/system/smart-ad-kiosk.service

sudo systemctl daemon-reload
sudo systemctl enable smart-ad-kiosk.service
log_info "smart-ad-kiosk.service enabled."

log_success "Installation complete! Please reboot your Raspberry Pi for services to start."
log_success "After reboot, the backend, database, and kiosk should start automatically."
log_success "You can access the admin dashboard from http://${PI_IP}:3001 (or your configured URL)."
log_success "Admin user: $ADMIN_USER"
log_success "Admin password: (the one you set)"