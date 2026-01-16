import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The admin dashboard will run on port 3001 to avoid conflicts
    // with the digital signage frontend (which might be on 3000).
    port: 3001,
    host: '0.0.0.0',
  },
})
