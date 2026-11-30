import { VitePWA } from 'vite-plugin-pwa';

/**
 * What the service worker is and is not for.
 *
 * It precaches the application shell so a phone on a dead signal opens to the
 * interface instead of the browser's offline page. It deliberately does not
 * cache API responses: a fleet map is a claim about where vehicles are *now*,
 * and serving yesterday's positions as though they were current is worse than
 * showing nothing. Live data stays network-only and the UI reports the failure.
 *
 * The demo build is excluded entirely. It already registers Mock Service
 * Worker to fake the whole API, and two service workers competing for the same
 * fetch handler is not a thing to debug in production.
 */
export const pwa = (mode: string) =>
  VitePWA({
    disable: mode === 'demo',
    registerType: 'autoUpdate',
    includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
    manifest: {
      name: 'Routly — Fleet Monitoring',
      short_name: 'Routly',
      description: 'Live map, trips, fuel and driver behaviour for your fleet.',
      // The install's identity, so moving start_url later does not make a new app.
      id: '/dashboard',
      start_url: '/dashboard',
      scope: '/',
      display: 'standalone',
      orientation: 'any',
      background_color: '#0f0f0f',
      // One colour only: a manifest cannot vary by colour scheme. Once the page
      // loads, index.html's per-scheme <meta name="theme-color"> takes over, so
      // this is just the splash-to-first-paint bar.
      theme_color: '#0f0f0f',
      categories: ['business', 'productivity', 'navigation'],
      // Chrome's richer install dialog. Captured from the demo build once the
      // lists had rendered; re-take them when the screens change shape.
      screenshots: [
        ...['phone-trips', 'phone-alerts', 'phone-maintenance'].map((name) => ({
          src: `/screenshots/${name}.png`,
          sizes: '540x960',
          type: 'image/png',
          form_factor: 'narrow' as const,
        })),
        ...['desktop-trips', 'desktop-maintenance'].map((name) => ({
          src: `/screenshots/${name}.png`,
          sizes: '1280x720',
          type: 'image/png',
          form_factor: 'wide' as const,
        })),
      ],
      // The long-press menu on the home-screen icon: the three places a
      // dispatcher goes first.
      shortcuts: [
        { name: 'Live map', url: '/dashboard' },
        { name: 'Alerts', url: '/dashboard/alerts' },
        { name: 'Trips', url: '/dashboard/trips' },
      ].map((shortcut) => ({
        ...shortcut,
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      })),
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        {
          src: '/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{css,html,woff2}', 'assets/{index,vendor-*,utils,ui,hooks}-*.js'],
      /**
       * Precache the shell, not the whole application.
       *
       * Precaching every chunk meant the worker pulled 3 MB the moment it
       * installed — which is straight after the first load, on the same phone
       * connection the page is still using, and on whatever data plan the
       * driver is paying for. The map alone is a megabyte and most sessions
       * never open the KPI board.
       *
       * Everything left out is still cached, just when it is first actually
       * needed: the runtime rule below keeps it from a second network trip.
       */
      globIgnores: ['**/node_modules/**', 'sw.js', 'workbox-*.js'],
      runtimeCaching: [
        {
          // Hashed filenames, so a hit can never be stale — a changed build
          // produces a different name rather than different content.
          urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith('/assets/'),
          handler: 'CacheFirst' as const,
          options: {
            cacheName: 'routly-assets',
            expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
          },
        },
      ],
      navigateFallback: '/index.html',
      // A navigation fallback that swallows /api would answer fetches with the
      // HTML shell, which fails as JSON somewhere far from the cause.
      navigateFallbackDenylist: [/^\/api\//],
      cleanupOutdatedCaches: true,
      clientsClaim: true,
    },
  });
