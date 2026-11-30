---
sidebar_position: 9
---

# Performance budget

A phone on a mid-tier connection pays for every kilobyte the browser must fetch before the first screen, so the frontend has a budget for that download and a script that fails when it is exceeded.

## What is measured

The **initial static import closure**: the entry chunk named in `dist/index.html` plus every chunk it imports statically, each gzipped. Dynamic `import()` is a later download and is not counted. It is measured on the **production** build (`build`), not `build:demo`, so Mock Service Worker and the mock data do not count.

| Date | Initial closure | Budget |
|------|-----------------|--------|
| 2026-10-21 | 417 KiB gzip (15 files, 1354 KiB raw) | 440 KiB |
| 2026-10-21, one locale at a time | 342 KiB gzip (15 files, 1111 KiB raw) | 360 KiB |
| 2026-10-21, unused barrel members and zod dropped | 257 KiB gzip (31 files, 798 KiB raw) | 270 KiB |

The largest parts after the locale split: React 81 KiB, i18n 75 KiB, forms 41 KiB, UI 34 KiB, the app entry 32 KiB.

## Running it

```bash
pnpm --filter @routly/frontend build
pnpm --filter @routly/frontend bundle:budget
```

It prints the ten largest files, the closure total and the budget, and exits 1 when over. `BUNDLE_BUDGET_KIB=300 pnpm --filter @routly/frontend bundle:budget` tries a tighter number without editing the script.

The budget lives in `apps/frontend/scripts/bundle-budget.mjs`. Lower it when a cut lands; raising it needs a reason in the pull request that does it. It is a local check, not a push or pull-request trigger, like the other heavy workflows.

## One language at a time

`src/i18n/index.ts` does not bundle both locales. It detects the language (stored choice, then the browser, then Russian), and an i18next backend fetches that locale's chunk (`ru` about 38 KiB gzip, `en` about 28 KiB) before the first render; `main.tsx` waits on `i18nReady`. Changing language loads the other chunk first, so no key is ever on screen. The cost is one extra request for the locale during startup, in parallel with the demo mocks and the first route.

### What took the closure from 342 to 257 KiB

- `"sideEffects"` on `@routly/shared`, `@routly/ui` and the frontend (`["**/*.css"]` for the last two). Without it the bundler had to keep every module a barrel re-exports, so the shell downloaded all of `@routly/ui` and `@/hooks` whether it used them or not. The production build resolves `@routly/shared` to its source, not the bundled `dist/index.js`, so the same applies to its schemas.
- `lib/urlState.ts` parses search params with small functions instead of zod. Nothing else in the first-paint path used zod, which was 41 KiB gzip.
- The `vendor-forms` chunk group is gone: it also carried React's own module, so every chunk that imports React fetched react-hook-form and zod with it. Forms now load with the routes that use them.

The cost is more, smaller files (31 instead of 15), fetched in parallel after the entry.
