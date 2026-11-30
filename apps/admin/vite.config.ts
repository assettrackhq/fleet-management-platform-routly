import path from 'node:path';
import { TanStackRouterVite } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [TanStackRouterVite(), react()],
  /**
   * Served from the root of its own hostname.
   *
   * Under the product's host (`/admin/`) the base would be an input to the
   * build — both the asset URLs and the router basepath derive from it. The
   * console has admin.routly.app to itself, so the base is a constant and
   * there is no `VITE_BASE_PATH`: one fewer thing a deploy can get wrong.
   */
  base: '/',
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    // 3000 is the product's.
    port: 3100,
    proxy: {
      // The backend answers on 3001 with no /api prefix, and production's nginx
      // strips the same prefix, so a developer and the server see one API.
      // `BACKEND_URL` moves it, for a machine where something else already has
      // that port — the proxy is the only way the session cookie stays
      // first-party, so pointing the console at another origin instead is not
      // an option.
      '/api': {
        target: process.env.BACKEND_URL || 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (apiPath) => apiPath.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
  build: {
    // An internal tool behind a login: a source map costs nothing here and
    // turns a production stack trace into a readable one.
    sourcemap: true,
  },
});
