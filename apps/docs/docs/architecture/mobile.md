---
title: "Mobile app"
description: "Where the Expo app fits: shared contract, own palette, polling and offline cache."
sidebar_position: 8
---

# Mobile app

The mobile app is an Expo (SDK 57, React Native, React 19) client for checking the fleet from a phone: live positions, alerts, trips, reports and settings. It talks to the same backend with the same accounts as the web app.

## Place in the system

The API response types come from the generated `@routly/sdk` contract. `@routly/shared` holds request and response Zod schemas, enums and domain rules. Sign-in is Better Auth email and password through `@better-auth/expo`; the native client completes sign-in by redirecting to the `routly://` scheme, which the backend trusts in `lib/auth.ts`. Sessions persist in `expo-secure-store` (keychain-backed; `localStorage` on the web dev build).

## What it shares and what it does not

It shares `@routly/shared`, `@routly/mocks` and `@routly/tokens` output. It does not share Tailwind or `@routly/ui`: styling is NativeWind with its own palette and radius scale in `apps/mobile/src/design/` (React Native has no CSS custom properties or theme swap). The rules that carry over from web: the file-size limit, the naming conventions, and UI strings in `i18n/` rather than in components. Deliberately absent: the KPI board, vehicle management and the admin section stay on the web (`apps/mobile/docs/SCREENS.md`).

## Data and offline

TanStack Query holds server data; the only Zustand store is `settingsStore` for user preferences (theme, language, units, widgets). A persisted cache (`apps/mobile/src/lib/queryPersister.ts`, one JSON document in the document directory via `expo-file-system`) keeps the last server answers across a cold start, so a phone without signal opens to the fleet as it was, not to empty screens. Poll intervals live in one place (`apps/mobile/src/lib/polling.ts`): fleet 60s, watched vehicle 30s, notifications 60s, unread badge 30s, vehicle events 60s. There are no push notifications; alerts are polled and read in the app.

## Navigation

Expo Router file routes: `(auth)/login`, then native tabs `(app)/live` (map with the fleet sheet, alerts, vehicle, driver and zone detail), `(timeline)` (trips and events), `(reports)` (figures, fuel, fuel events, driving, saved and preset reports) and `(settings)` (profile, notifications). See [Mobile screens](../mobile/screens.md).

## Endpoint contract checks

The transports in `apps/mobile/src/api/` are hand-written string literals, which compile even when mistyped. `scripts/check-endpoints.mjs` (repo root, run in CI as `pnpm boundaries`) reads every `/v1/...` literal out of `apps/mobile/src/api`, the admin call sites and the mock handlers, and checks each exists in `packages/sdk/openapi.json`.

## Source files

- `apps/mobile/docs/ARCHITECTURE.md`, `apps/mobile/docs/SCREENS.md`, `apps/mobile/app/`
- `apps/mobile/src/api/`, `apps/mobile/src/hooks/`, `apps/mobile/src/stores/settingsStore.ts`
- `apps/mobile/src/lib/queryPersister.ts`, `apps/mobile/src/lib/polling.ts`, `apps/mobile/src/lib/auth.ts`
- `apps/mobile/src/design/`, `apps/mobile/src/mocks/`, `apps/mobile/app.json`, `scripts/check-endpoints.mjs`

## Related

- [Mobile app overview](../mobile/overview.md)
- [Mobile screens](../mobile/screens.md)
- [The OpenAPI contract](../api/contract.md)
