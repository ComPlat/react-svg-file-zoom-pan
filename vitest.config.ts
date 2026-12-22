import { defineConfig } from 'vitest/config';

// React 17 (which the ELN uses) is checked against the built package by
// `pnpm smoke:react17`, in an install of its own: aliasing it in here does
// not reach react-dom's CommonJS `require('react')`.
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/**/__tests__/**'],
      reporter: ['text', 'json-summary'],
    },
  },
});
