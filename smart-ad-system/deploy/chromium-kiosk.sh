#!/bin/bash

# ==============================================================================
# Chromium Kiosk Mode Start Script
# ==============================================================================
# This script launches the Chromium web browser in "kiosk" mode, which means
# it runs in fullscreen without any window decorations, toolbars, or menus.
# It's perfect for a digital signage player.
# ==============================================================================

# --- Configuration ---
# [AUDIT] The URL to open in the browser.
# For production, this should point to where your built frontend is served.
# Typically, this will be served by a lightweight web server (e.g., Nginx)
# on port 80 or 443.
#
# IMPORTANT: Update this URL for your production deployment!
URL="${KIOSK_URL:-http://localhost:80}"

echo "Waiting for frontend server to be ready on $URL..."

# --- Wait for Frontend Server ---
# This loop will continuously try to connect to the frontend's URL.
# This prevents Chromium from starting too early and showing a "connection refused" error
# if the backend/frontend servers are still initializing.
while ! curl -s --head  --request GET "$URL" | grep "200 OK" > /dev/null; do
  echo "Frontend not ready yet. Retrying in 5 seconds..."
  sleep 5
done

echo "Frontend server is up. Launching Chromium in kiosk mode."

# --- Kill any existing Chromium processes ---
# This ensures that we start with a clean slate and don't have multiple
# browser windows open.
pkill -o chromium-browser || true # Use '|| true' to prevent script from failing if no process is found.

# --- Launch Chromium ---
# These flags configure Chromium for an optimal kiosk experience on a Raspberry Pi.
#
# --noerrdialogs:        Suppresses error dialogs.
# --disable-infobars:    Disables "Chromium is being controlled by automated
#                        test software" and other informational bars.
# --kiosk:               Enables fullscreen kiosk mode.
# --incognito:           Starts in incognito mode to prevent caching issues and
#                        "restore pages" popups after a crash.
# --autoplay-policy=...: Allows video and audio to play automatically without
#                        user interaction, which is essential for a signage player.
# --check-for-update...: Disables the automatic update check.
# --no-first-run:        Skips the first-run wizard.
# --touch-events=...:    Enables touch events if you're using a touchscreen.
# --disable-features=...:  Disables various features that are not needed for a
#                          kiosk and can improve performance on a Raspberry Pi.
# --enable-features=...: Enables specific features that can help with performance.
#
# [AUDIT] Further Kiosk Hardening:
# To fully lock down the kiosk (e.g., disable Alt+F4, Ctrl+W, Ctrl+Alt+Del),
# you typically need to configure the underlying Window Manager (e.g., Openbox,
# Fluxbox) or run Chromium in a restricted X server session (e.g., `Xinit`).
# This script focuses on Chromium's own flags.
#
# The final argument is the URL to open.

chromium-browser \
  --noerrdialogs \
  --disable-infobars \
  --kiosk \
  --incognito \
  --autoplay-policy=no-user-gesture-required \
  --check-for-update-interval=31536000 \
  --no-first-run \
  --touch-events=enabled \
  --disable-features=TranslateUI,MediaRouter,Notifications \
  --enable-features=WebUIDarkMode,ForceDark,HardwareMediaKeyHandling \
  "$URL"
