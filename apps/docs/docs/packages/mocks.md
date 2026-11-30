---
title: "Package: @routly/mocks"
description: "The seeded demo fleet and MSW handlers for web demo, mobile demo and tests."
sidebar_position: 6
---

# Package: @routly/mocks

## Purpose

One demo fleet for the web demo, the mobile demo and the tests. It lives in its own package so both demos show the same company, and the same handlers back the web app's tests, so a fixture that drifts from the API shape fails a test instead of misleading a demo.

## Entry points

Built with tsup to `dist/`, with a `development` condition pointing at `src/` for workspace use:

| Entry | Use |
|---|---|
| `.` | Data, handlers and live fixtures; import types and builders from here |
| `./browser` | `worker` (MSW service worker) for the hosted demo, started when `VITE_DEMO=true` |
| `./node` | `server` (MSW node server) for Vitest; unhandled requests are bypassed |
| `./native` | `server` for React Native, started when `EXPO_PUBLIC_DEMO=true`; patches `fetch` directly because the MSW interceptor does not survive the platform |
| `./local-state` | `seedDemoLocalState()` and `DEMO_KPI_CARDS`: the KPI board kept in `localStorage`, which no mock handler can fill |

## Data

- `seeded.ts`: deterministic generator (`mulberry32` PRNG with small word lists) behind the fleet. The same seed gives the same fleet on every reload.
- `realism.ts`: keeps the dataset plausible. Vehicles sit near real road corridors around Warsaw with a small jitter, and per-vehicle stats are derived from one another so compared figures agree.
- `live.ts`: fixtures for screens the wildcard handlers used to answer with nothing: the live fleet board, alerts, KPI cards and related shapes, derived from the same seeded fleet so a vehicle named on one screen is the same one on the map.
- `data/`: fleet, trips, events, auth, webhooks and helpers. `operations/`: per-area builders such as fuel, geofences and notifications.
- `handlers/`: one module per area plus `fallback.ts` wildcards, composed last. An unmocked `GET /v1/*` answers an empty page; unmocked mutations answer success.

## Adding or changing data

Edit `src/`, rebuild, and keep the contract tests green:

```bash
pnpm --filter @routly/mocks build
pnpm --filter @routly/mocks test
```

`contract.test.ts` types the fixtures against the generated SDK paths, and `handlers.contract.test.ts` checks the handlers. A mock that merely looks plausible renders blank rows, so mismatches fail here rather than in the demo.

## Limits

Anything without a handler hits the wildcards: reads come back empty, writes report success. A new API route needs a handler or a `live.ts` fixture before the demo shows it. Browser `localStorage` seeding never overwrites an existing board.

## Source files

- `packages/mocks/package.json`
- `packages/mocks/src/index.ts`
- `packages/mocks/src/browser.ts`
- `packages/mocks/src/node.ts`
- `packages/mocks/src/native.ts`
- `packages/mocks/src/localState.ts`
- `packages/mocks/src/seeded.ts`
- `packages/mocks/src/realism.ts`
- `packages/mocks/src/live.ts`
- `packages/mocks/src/handlers/`
- `packages/mocks/src/operations/`
- `packages/mocks/src/data/`
- `packages/mocks/src/contract.test.ts`
- `packages/mocks/src/handlers.contract.test.ts`

## Related

- [Demo mode](../getting-started/demo-mode.md)
- [Testing](../development/testing.md)
