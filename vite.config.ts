import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es', 'cjs'],
      fileName: 'react-sigplot',
    },
    sourcemap: true,
    rollupOptions: {
      external: [/^react($|\/)/, /^sigplot($|\/)/],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    // Node's built-in localStorage (Node 22.4+) conflicts with jsdom's and
    // warns on every worker; let jsdom provide it. Older Node rejects the flag.
    execArgv: process.allowedNodeEnvironmentFlags.has(
      '--experimental-webstorage',
    )
      ? ['--no-experimental-webstorage']
      : [],
  },
});
