import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // the design checks write screenshots under .taste-skill and dist: never reload the page for them
    watch: { ignored: ['**/.taste-skill/**', '**/dist/**', '**/shots/**'] }
  }
});
