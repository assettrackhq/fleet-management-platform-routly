---
title: "Mobile app overview"
description: "What the phone app does, what it leaves to the web app, and how it relates to the platform."
sidebar_position: 1
---

# Mobile app overview

Routly Fleet Mobile is an Expo (React Native) client for the same API and the same accounts as the web app. It is for checking and reacting — one vehicle, one driver, one alert — not for configuring the fleet.

## What it is

- Expo SDK 57 on React Native 0.86 with React 19, file-based routing via Expo Router v6.
- Styling with NativeWind v4 and Tailwind CSS v3; server state in TanStack Query v5, user preferences in a Zustand `settingsStore`.
- API response types come from `@routly/sdk`; `@routly/shared` holds request and response Zod schemas, enums and domain rules.
- Sign-in is email and password through Better Auth against whatever `EXPO_PUBLIC_API_URL` points at. Accounts are invite-only and created in the web app; the phone app has no sign-up.
- The session lives in `expo-secure-store` on native and `localStorage` on web.

## What it can do

Four tabs, owned by `app/(app)/_layout.tsx`:

- Live: fleet map with a sheet of vehicles and drivers, alerts, vehicle detail, driver detail with call, text and email actions, and geofence detail.
- Timeline: trips and events in one ordered feed, plus trip detail with classification.
- Reports: period figures with previous-window comparison, fuel, fuel events, driving scores, and saved reports run for a period and shared as CSV.
- Settings: profile (read-only), notification preferences, appearance, units and language (English and Spanish).

There is no push delivery. Alerts are polled from `/v1/notifications` while the app is open and counted as a badge on the Live tab.

## What stays on the web

The KPI board builder, vehicle management (forms, sensor configuration, tracker presets) and the admin section (webhooks, event types, access grants) are web-only. Geofences can be viewed and their traffic read on the phone but not drawn. Reports can be run and shared but not built.

## Platforms

Native iOS and Android builds carry the full app with a MapLibre map. The web target replaces the map with a vehicle list and exists for looking at screens quickly, not as a third client.

## Demo build

Setting `EXPO_PUBLIC_DEMO=true` serves the seeded fleet from `@routly/mocks` and the app never speaks to a backend. A demo build skips sign-in and opens signed in as Demo Admin.

## Source files

- `apps/mobile/docs/ARCHITECTURE.md`
- `apps/mobile/docs/SCREENS.md`
- `apps/mobile/package.json`
- `apps/mobile/app.json`

## Related

- [Mobile setup](./setup.md)
- [Mobile screens](./screens.md)
- [Releasing the mobile app](./release.md)
