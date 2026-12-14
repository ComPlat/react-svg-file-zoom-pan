import { defineConfig } from 'vite';

// The demo page (`pnpm demo`, run from the repository root). `base: './'` lets
// the built page work from any path, such as the repository's GitHub Pages site.
export default defineConfig({
  root: 'demo',
  base: './',
  build: { outDir: '../demo-dist', emptyOutDir: true },
});
