import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The frontend development server will run on port 3000.
    port: 3000,
    // Proxy API requests to the backend.
    // This is a crucial piece for development. It tells the Vite dev server
    // to forward any requests to `/api` or `/media` to the backend server
    // running on `http://localhost:8000`. This avoids CORS issues during development.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      }
    }
  }
})
