import path from 'node:path';
import { TanStackRouterVite } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { rhfNoMemo } from './scripts/rhfNoMemo.mjs';
import { APP_SRC, appChunk, vendorChunk } from './vite/chunks';
import { deferStylesheet } from './vite/deferStylesheet';
import { pwa } from './vite/pwa';

export default defineConfig(({ mode }) => ({
  plugins: [
    TanStackRouterVite(),
    // The React Compiler memoises components and hooks for us. Its lint rules
    // were already on and reporting; every place it said it could not compile
    // has been dealt with, so switching the compiler itself on is what makes
    // those rules worth having.
    //
    // `compiler`, not `babel: { plugins: [...] }` — this plugin takes the
    // compiler as a first-class option and ignores an unknown `babel` key in
    // silence, so the Babel spelling builds happily and does nothing at all.
    //
    // `oxc-transform-react` and `babel-plugin-react-compiler` stay in
    // devDependencies for this line: nothing in src/ imports them, but the
    // build fails without them ("React Compiler requires ..."). Grep-clean
    // is not unused here.
    //
    // Modules importing react-hook-form are left out of it: see rhfNoMemo.mjs.
    ...rhfNoMemo(),
    react({ compiler: true }),
    pwa(mode),
    deferStylesheet(),
  ],
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, './src') },
      // The package's own entry is one bundled file whose schemas run at import,
      // so the first paint paid for every one of them. Its source is tree-shaken
      // per module (`sideEffects: false`). Subpaths such as /telemetry stay as is.
      {
        find: /^@routly\/shared$/,
        replacement: path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      },
    ],
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
        // The live fleet streams over `/api/v1/fleet/stream`, which upgrades
        // to a WebSocket — without this the dev proxy answers the upgrade
        // with plain HTTP and the app falls back to polling.
        ws: true,
      },
      // OAuth discovery for AI agents lives at the origin root (RFC 9728 /
      // RFC 8414), so it goes to the backend with its path intact, as nginx
      // does in production. Set PUBLIC_URL=http://localhost:3000 on the backend.
      '/.well-known/oauth-': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    /**
     * No `<link rel="modulepreload">` for the entry graph.
     *
     * Vite emits one per chunk — sixteen of them — and the browser starts all
     * sixteen the moment it sees them, saturating the link and holding the
     * first paint until the last one lands. The shell in `index.html` was
     * ready to paint at 173 ms and did not appear until 1780 ms.
     *
     * Measured on a mid-range phone profile (4x CPU, 1.6 Mbps, 150 ms RTT),
     * dashboard, gzip on:
     *
     *            first paint    app on screen
     *   preload      1780 ms          2784 ms
     *   none          368 ms          2903 ms
     *
     * So this buys 1.4 s of first paint for 119 ms of full readiness, which on
     * a phone is the difference between a branded shell and a white screen.
     * Nothing breaks without the hint: the imports are discovered a round trip
     * later, not skipped.
     */
    modulePreload: false,
    // No public source maps: they nearly tripled the shipped payload and exposed
    // readable source for a self-hosted OSS product. Match the admin app default.
    sourcemap: false,
    rollupOptions: {
      output: {
        // Vite 8 bundles with Rolldown: `manualChunks` is the deprecated spelling.
        codeSplitting: {
          groups: [
            {
              name: (id: string) => vendorChunk(id),
              test: /node_modules/,
              priority: 10,
            },
            {
              name: (id: string) => appChunk(id, 'shell'),
              test: APP_SRC,
              tags: ['$initial'],
              minShareCount: 2,
              includeDependenciesRecursively: false,
              priority: 2,
            },
            {
              name: (id: string) => appChunk(id, 'shared'),
              test: APP_SRC,
              minShareCount: 2,
              includeDependenciesRecursively: false,
              priority: 1,
            },
          ],
        },
      },
    },
  },
}));
