# Admin Dashboard for Digital Signage

This is a React-based frontend application that provides a web interface for managing a **Smart Advertisement System**. It allows an administrator to upload media, create playlists, and monitor the status of a remote digital signage player (typically a Raspberry Pi).

This dashboard runs on an administrator's computer or mobile browser and connects to the signage system's backend API over the network.

---

## Features

-   **User Authentication**: Secure login page.
-   **Dashboard Overview**: At-a-glance view of system status.
-   **Media Management**: Upload and delete images/videos.
-   **Playlist Management**: Create and edit content playlists.
-   **Device Status**: Monitor the player's real-time status.
-   **Remote Control**: Trigger actions like playlist refreshes.

---

## Setup and Usage

This guide covers setting up and running the admin dashboard frontend. For setting up the backend server on the Raspberry Pi, please refer to the main project's `README.md` file in the `smart-ad-system` directory.

### Prerequisites

-   [Node.js](https://nodejs.org/) (v16 or later)
-   npm (included with Node.js)
-   A running instance of the backend server.

### Step 1: Install Dependencies

Install all the required Node.js packages.

```bash
npm install
```

### Step 2: Configure the Backend API URL

This is the **most important step** to connect the dashboard to your Raspberry Pi.

1.  Open the file: `src/services/api.js`.
2.  Find the following line:

    ```javascript
    const API_BASE_URL = ''; // <-- ADD YOUR RASPBERRY PI BACKEND API URL HERE
    ```

3.  Set this variable to the URL of your backend server.

    -   **If on the same local network**, use the Pi's IP address:
        ```javascript
        const API_BASE_URL = 'http://192.168.1.100:8000';
        ```

    -   **If you have a public URL** (e.g., from a secure tunnel), use that:
        ```javascript
        const API_BASE_URL = 'https://your-public-tunnel-name.trycloudflare.com';
        ```

    *Note: If you run the app without setting this URL, it will use mock, simulated data for demonstration and development purposes.*

### Step 3: Run the Development Server

Start the React application.

```bash
npm run dev
```

The admin dashboard will now be running and accessible at **`http://localhost:3001`**.

---
## Security

Authentication logic in this frontend is for UI purposes only. Real security is handled by the backend. For a production environment, ensure the backend uses a robust authentication mechanism like JWT (JSON Web Tokens).