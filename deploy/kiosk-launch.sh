#!/bin/bash

# ==============================================================================
# Chromium Kiosk Mode Start Script (kiosk-launch.sh)
# ==============================================================================
# This script launches the Chromium web browser in "kiosk" mode, which means
# it runs in fullscreen without any window decorations, toolbars, or menus.
# It's perfect for a digital signage player.
#
# This script is designed to be called by a systemd service.
# ==============================================================================

# --- Configuration ---
# The URL to open in the browser. This is passed via the systemd service
# environment variable KIOSK_URL. If not set, it defaults to http://localhost:80.
URL="${KIOSK_URL:-http://localhost:80}"

# --- Set DISPLAY if not already set (common for systemd services launching GUI apps) ---
# Attempt to find an active display. This is a common heuristic.
if [ -z "$DISPLAY" ]; then
  export DISPLAY=":0"
fi

echo "Waiting for frontend server to be ready on $URL..."

# --- Wait for Frontend Server ---
# This loop will continuously try to connect to the frontend's URL.
# This prevents Chromium from starting too early and showing a "connection refused" error
# if the backend/frontend servers are still initializing.
# Using 'wget --spider' is often more lightweight than curl for just checking availability.
while ! wget --spider --quiet "$URL" 2>/dev/null; do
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
# Further Kiosk Hardening:
# To fully lock down the kiosk (e.g., disable Alt+F4, Ctrl+W, Ctrl+Alt+Del),
# you typically need to configure the underlying Window Manager (e.g., Openbox,
# Fluxbox) or run Chromium in a restricted X server session (e.g., `Xinit`).
# This script focuses on Chromium's own flags.
#
# The final argument is the URL to open.

# Use nohup and & to detach Chromium from the script's process,
# allowing the systemd service to report success even if Chromium itself
# runs for a long time.
nohup chromium-browser \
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
  "$URL" > /dev/null 2>&1 &

echo "Chromium launched. PID: $!"
