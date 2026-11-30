import type * as Preset from '@docusaurus/preset-classic';
import type { Config } from '@docusaurus/types';
import { tokensDarkBridge } from './src/plugins/tokensDarkBridge';
import { routlyPrismTheme } from './src/prismTheme';

const GITHUB = 'https://github.com/assettrackhq/fleet-management-platform-routly';

const config: Config = {
  title: 'Routly Docs',
  tagline: 'Open-source fleet management: GPS tracking, trips, fuel, geofences and driver scoring.',
  favicon: 'img/favicon.svg',

  url: 'https://docs.routly.app',
  baseUrl: '/',
  organizationName: 'assettrackhq',
  projectName: 'fleet-management-platform-routly',

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'throw',
      onBrokenMarkdownImages: 'throw',
    },
  },

  // note: `useCssCascadeLayers` stays off. Lightning CSS lowers the layers to
  // `:not(#id)` specificity hacks in the production build only, which let
  // Infima's `:root` variables beat `src/css/custom.css`; dev and build then disagree.
  future: {
    v4: { removeLegacyPostBuildHeadAttribute: true },
  },

  i18n: { defaultLocale: 'en', locales: ['en'] },

  plugins: [tokensDarkBridge],

  presets: [
    [
      'classic',
      {
        // Docs-only: the docs are the site, mounted at the root. `docs/intro.md`
        // carries `slug: /`, so there is no landing page to maintain.
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: `${GITHUB}/edit/main/apps/docs/`,
        },
        blog: false,
        theme: {
          customCss: [
            './src/css/custom.css',
            './src/css/layout.css',
            './src/css/chrome.css',
            './src/css/content.css',
          ],
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: { defaultMode: 'light', respectPrefersColorScheme: true },
    navbar: {
      title: 'Routly Docs',
      logo: { alt: 'Routly', src: 'img/logo.svg', srcDark: 'img/logo-dark.svg' },
      items: [
        {
          to: '/getting-started/quickstart',
          activeBasePath: '/getting-started',
          label: 'Getting started',
          position: 'left',
        },
        { to: '/api/overview', activeBasePath: '/api', label: 'API', position: 'left' },
        {
          to: '/self-hosting/overview',
          activeBasePath: '/self-hosting',
          label: 'Self-hosting',
          position: 'left',
        },
        { href: GITHUB, label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      style: 'light',
      links: [
        {
          items: [
            { label: 'GitHub', href: GITHUB },
            { label: 'Live demo', href: 'https://demo.routly.app' },
            { label: 'AGPL-3.0 licence', href: `${GITHUB}/blob/main/LICENSE` },
            { label: 'Commercial licence', href: `${GITHUB}/blob/main/LICENSE-COMMERCIAL.md` },
          ],
        },
      ],
      copyright: 'Routly is dual-licensed: AGPL-3.0, or a commercial licence.',
    },
    prism: {
      theme: routlyPrismTheme,
      darkTheme: routlyPrismTheme,
      additionalLanguages: ['bash', 'json', 'yaml', 'sql', 'diff', 'docker', 'nginx', 'toml'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
