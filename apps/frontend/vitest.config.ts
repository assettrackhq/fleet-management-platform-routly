import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // Node's Request refuses the relative `/api` the client defaults to, so the
    // MSW-backed screen tests need an absolute origin before the client loads.
    env: { VITE_API_URL: 'http://test.local/api' },
    deps: {
      // Each barrel is ~300 files natively, 3-4 s per worker on Windows; bundled once.
      optimizer: { client: { enabled: true, include: ['date-fns', 'date-fns/locale'] } },
    },
    // Half the cores: the main process transforms for every worker and needs
    // one, and past that workers only queue for CPU until 5 s timeouts fire.
    maxWorkers: '50%',
    // Transforms were 10-25% of a run and identical between runs.
    fsModuleCache: true,
    // jsdom costs seconds per file, and half the files are logic with no DOM, so
    // `.ts` files run under node; one that needs a DOM opts back in with a
    // `@vitest-environment jsdom` docblock.
    //
    // The DOM files run in vmForks: a worker process is reused across files and
    // each file gets a fresh VM context, instead of a new process per file that
    // re-requires and re-JITs jsdom, React and Radix. That per-file start was
    // most of a run's CPU (20 s → 6 s), and on a loaded machine it starved the
    // tests into their 5 s / 1 s timeouts. Logic files stay in forks: one of
    // them redefines `window.location`, which a VM context does not allow.
    projects: [
      {
        extends: true,
        test: { name: 'dom', include: ['src/**/*.test.tsx'], pool: 'vmForks' },
      },
      {
        extends: true,
        test: { name: 'logic', include: ['src/**/*.test.ts'], environment: 'node' },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      exclude: ['node_modules/', '*.config.*', 'src/test/**', '**/*.test.{ts,tsx}', '**/types.ts'],
      thresholds: {
        // Set a couple of points under what the suite measures today
        // (42.3/53.38/25.81/40.84 statements/branches/functions/lines), so this is a
        // ratchet: it fails when coverage drops rather than describing an
        // ambition. The 10% it replaced had been passing since the suite was
        // four files, and half the tests could have been deleted under it.
        statements: 40,
        branches: 50,
        functions: 24,
        lines: 38,
      },
    },
  },
});
