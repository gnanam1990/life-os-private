import { defineConfig, type Plugin } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { downloadVars, downloads, renderAvailability, renderMarkers } from './src/downloads';

// Fills the {{dl.*}} markers in index.html from src/downloads.json, in dev and
// in the build, so the download buttons are plain links in the shipped HTML.
function downloadLinks(): Plugin {
  return {
    name: 'lifeos-download-links',
    transformIndexHtml: { order: 'pre', handler: (html) => renderMarkers(renderAvailability(html, downloads), downloadVars(downloads)) },
  };
}

// Static landing page. `base: './'` keeps every asset path relative, so the
// built dist/ folder works from any host path or straight from disk.
export default defineConfig({
  base: './',
  plugins: [downloadLinks(), tailwindcss()],
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
});
