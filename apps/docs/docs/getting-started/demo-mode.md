---
title: "Demo mode"
description: "Run the web or mobile app against the seeded demo fleet with no backend at all."
sidebar_position: 2
---

# Demo mode

## What demo mode is

In demo mode the app answers its own API from seeded fixtures, so nothing reaches a server. The web app uses an MSW service worker (`packages/mocks/src/browser.ts`, started from `main.tsx` only when `VITE_DEMO=true`). The fleet is 28 assets in Warsaw with 20 drivers in four groups; four assets are unpowered trailers with no drivers.

The public demo, screenshots, front-end work without a backend, and the demo recording all use it.

## Run the web demo

```bash
pnpm --filter @routly/frontend dev:demo
```

`dev:demo` is `vite --mode demo` on port 3000. `--mode demo` loads `apps/frontend/.env.demo`, which sets `VITE_DEMO=true` and blanks `VITE_API_URL`. The blank URL forces same-origin `/api/...` calls so the worker intercepts them; without it the demo would talk to whatever real URL sits in `.env.local`.

## Run the mobile demo

```bash
cd apps/mobile
pnpm demo      # EXPO_PUBLIC_DEMO=true expo start
pnpm demo:ios  # EXPO_PUBLIC_DEMO=true expo run:ios
```

React Native has no service worker, so the mobile demo patches `globalThis.fetch` instead (`packages/mocks/src/native.ts`, started from `apps/mobile/src/mocks/boot.ts` before anything else is imported). The handlers underneath are the same ones the web demo runs. A release build sets `EXPO_PUBLIC_DEMO` on the archive command, because it is read when the bundle is built; see [Releasing the mobile app](../mobile/release.md). `apps/mobile/scripts/check-demo-bundle.sh` tells the two builds apart from the bundle by the `routly-build-demo` marker string.

## What is faked and what is not

The handlers in `packages/mocks/src/handlers` cover account, fleet, maintenance, operations, realtime, device commands and API keys. `live.ts` derives the live-looking screens from the same seeded fleet, so a vehicle named on the alerts screen is the one on the map. `localState.ts` seeds the KPI board into an empty browser's `localStorage` and never overwrites an existing board.

Anything with no handler falls through to the wildcards: an unmocked `GET` answers an empty page and an unmocked mutation answers success, and unmatched requests on mobile go to the network and fail visibly.

## Changing the demo data

Edit `src` under `packages/mocks`, then rebuild:

```bash
pnpm --filter @routly/mocks build
```

The package ships from `dist` (`tsup` build). Two contract tests pin the fixtures to the real API types: `contract.test.ts` types the fixtures against `@routly/sdk` paths, and `handlers.contract.test.ts` checks the handlers against the same contract.

## Deploying the demo

The demo is published by hand: `pnpm deploy:demo` in `apps/frontend/` builds the workspace packages, builds with `--mode demo` and publishes to Cloudflare Pages with wrangler. Wrangler has to be signed in to the Cloudflare account that owns the `routly-demo` project, with `wrangler login` or with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment. No workflow rebuilds it, so publish after a frontend change you want shown.

The README tour recording comes from the same bundle:

```bash
pnpm record:demo
```

It records `docs/assets/demo.webp` with Playwright against the demo build and needs `ffmpeg`, `img2webp` and Playwright's Chromium on `PATH`.

## Source files

- `apps/frontend/package.json`
- `apps/frontend/.env.demo`
- `apps/frontend/src/main.tsx`
- `apps/frontend/src/lib/demoMocks.ts`
- `packages/mocks/package.json`
- `packages/mocks/src/browser.ts`
- `packages/mocks/src/native.ts`
- `packages/mocks/src/localState.ts`
- `packages/mocks/src/live.ts`
- `packages/mocks/src/handlers/index.ts`
- `packages/mocks/src/data/fleet.ts`
- `packages/mocks/src/realism.ts`
- `apps/mobile/package.json`
- `apps/mobile/.env.example`
- `apps/mobile/src/mocks/boot.ts`
- `apps/mobile/scripts/check-demo-bundle.sh`
- `scripts/record-demo.mjs`

## Related

- [Package: @routly/mocks](../packages/mocks.md)
- [Local development](./local-development.md)
- [Mobile setup](../mobile/setup.md)
