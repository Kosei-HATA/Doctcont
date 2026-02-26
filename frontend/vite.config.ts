import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    proxy: {
      // Proxy all /api requests to the backend in development
      // This avoids Safari CORS / SameSite cookie issues completely
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        // Don't rewrite path — backend already expects /api prefix
      },
    },
  },
})
