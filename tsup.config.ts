import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2020',
  external: ['react', 'react-dom'],
  // The classic runtime (`React.createElement`, tsconfig `jsx: react`), not
  // the automatic one: its `react/jsx-runtime` import does not resolve in an
  // ES module under React 17, which has no `exports` map (webpack 5 and Node
  // both refuse it).
  esbuildOptions(options) {
    options.jsx = 'transform';
  },
});
