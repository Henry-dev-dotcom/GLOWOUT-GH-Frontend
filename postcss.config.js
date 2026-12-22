import { fileURLToPath } from 'node:url';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';
import scale from './postcss-scale.js';
// The config is named by its full path, so Tailwind finds it whichever folder Vite starts from.
export default {
  plugins: [
    tailwindcss({ config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) }),
    scale(),
    autoprefixer()
  ]
};
