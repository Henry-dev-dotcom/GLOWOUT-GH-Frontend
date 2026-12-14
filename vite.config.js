import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // the design checks write screenshots under .taste-skill and dist: never reload the page for them
    watch: { ignored: ['**/.taste-skill/**', '**/dist/**', '**/shots/**'] },
    // like the Vercel rewrite in production: /api goes to the API, so its cookies are first-party
    proxy: { '/api': { target: process.env.VITE_DEV_API || 'http://localhost:5000', changeOrigin: true } }
  }
});
