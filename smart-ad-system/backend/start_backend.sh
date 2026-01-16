#!/bin/bash

# This script is used to start the backend server.
# It's intended to be run from the root of the `backend` directory.

# --- Optional: Activate Virtual Environment ---
# If you are using a virtual environment (recommended), uncomment the next line.
# Make sure the path to your virtual environment is correct.
#
# echo "Activating virtual environment..."
# source venv/bin/activate

# --- Run Database Migrations (Optional but Recommended) ---
# Alembic is used to manage database schema changes over time.
# Before starting the server, it's good practice to apply any pending migrations.
#
# echo "Running database migrations..."
# alembic upgrade head

# --- Start the Uvicorn Server ---
# This command starts the FastAPI application using the Uvicorn ASGI server.
#
# --host 0.0.0.0: Makes the server accessible on the local network. This is
#                 essential for the Raspberry Pi setup where the frontend
#                 (in Chromium) needs to connect to it.
# --port 8000:     Specifies the port to run on.
# app.main:app:    Tells Uvicorn where to find the FastAPI application instance.
#                 It means "in the file `app/main.py`, find the object named `app`".
# --reload:        Enables auto-reloading when code changes are detected.
#                 This is great for development but should be removed for production.
echo "Starting backend server on http://0.0.0.0:8000"
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
