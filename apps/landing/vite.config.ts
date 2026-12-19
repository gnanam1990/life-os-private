import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Static landing page. `base: './'` keeps every asset path relative, so the
// built dist/ folder works from any host path or straight from disk.
export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
});
