import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Unit tests for the app's pure logic — status, formatting, event copy.
 *
 * Screens are not tested here: rendering React Native needs a native runtime
 * this config deliberately does not pull in. What is worth testing is what used
 * to be wrong, and that is all plain functions.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
