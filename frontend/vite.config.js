import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // The browser talks to one origin; Vite forwards API calls to Express.
    proxy: { '/api': 'http://127.0.0.1:5000' },
  },
});
