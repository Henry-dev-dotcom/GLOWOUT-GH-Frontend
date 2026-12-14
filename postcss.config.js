import { fileURLToPath } from 'node:url';
// The config is named by its full path, so Tailwind finds it whichever folder Vite starts from.
export default {
  plugins: {
    tailwindcss: { config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) },
    autoprefixer: {}
  }
};
