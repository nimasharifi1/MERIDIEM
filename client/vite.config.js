import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // Lets us write: import Button from '@/components/ui/Button'
      '@': new URL('./src', import.meta.url).pathname.replace(
        /^\/([A-Za-z]:)/,
        '$1',
      ),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // In development the browser talks only to Vite (one origin).
      // Vite forwards API and image requests to Express.
      // changeOrigin must stay false: the server's CSRF guard compares the
      // browser's Origin with the Host header, so Host must stay "localhost:5173".
      // (The string shorthand '/api': 'http://...' turns changeOrigin ON.)
      '/api': { target: 'http://localhost:3001', changeOrigin: false },
      '/uploads': { target: 'http://localhost:3001', changeOrigin: false },
    },
  },
});
