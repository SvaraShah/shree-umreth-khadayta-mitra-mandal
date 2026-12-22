import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    setupFiles: ['./src/tests/envSetup.js'],
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
  },
});
