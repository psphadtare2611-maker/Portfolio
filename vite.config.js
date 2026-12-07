import { defineConfig } from 'vite';

// Relative base so the build works on GitHub Pages sub-paths as well as a root domain.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
});
