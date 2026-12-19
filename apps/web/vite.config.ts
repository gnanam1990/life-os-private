import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { phosphorWeights } from '../../tools/phosphor-weights.mjs';

const SCHEMA_MODULE = /[\\/]node_modules[\\/].*[\\/]zod[\\/]|[\\/]packages[\\/]contracts[\\/]src[\\/]schemas[\\/]/;

export default defineConfig({
  plugins: [react(), tailwindcss(), phosphorWeights()],
  build: {
    outDir: 'dist',
    // tools/check-bundle.mjs reads the manifest to hold the per-route budget.
    manifest: true,
    rollupOptions: {
      // Schema builders have no side effects, so a schema nobody uses is left out of the page.
      // Without this every zod schema in @lifeos/contracts reached the first paint.
      treeshake: { manualPureFunctions: ['z'] },
      output: {
        // zod and the contract schemas are one chunk, loaded by the screens that check data.
        manualChunks: (id) => (SCHEMA_MODULE.test(id) && !id.includes('thread-timing') ? 'schemas' : undefined),
      },
    },
  },
});
