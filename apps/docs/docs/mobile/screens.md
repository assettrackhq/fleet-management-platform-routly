---
title: "Mobile screens"
description: "Every screen and route in the app with its purpose."
sidebar_position: 3
---

# Mobile screens

## Navigation

Four native tabs — Live, Timeline, Reports, Settings — plus an auth stack with the login screen. Unauthenticated users are redirected to `/(auth)/login`. The unread alert count rides as a badge on the Live tab. UI strings live in `apps/mobile/src/i18n/locales/` (`en.ts`, `es.ts`), never in components.

## Live

- `live/` — full-bleed MapLibre map with the fleet in a bottom sheet at three heights. Status counts filter the list; search covers name, plate, make, model and driver. Floating controls locate the user, toggle geofence zones and open alerts. Status is derived from each vehicle's last position via `@routly/shared`.
- `live/alerts` — notifications with All, Unread, Critical, Warning and Info filters. Tapping an alert marks it read and opens its vehicle.
- `live/vehicle/[id]` — map with today's track, vehicle card, driver card with a call action, today's distance, trips, idling and speeding, plus recent events.
- `live/driver/[id]` — contact details with call, text and email actions, eco score ring, distance, duration and trip count, and recent trips. Read-only; driver records are edited in the web app.
- `live/zone/[id]` — one geofence with its map shape, category and visits. Read-only; zones are drawn in the web app.

## Timeline

- `(timeline)/` — trips and events in one feed, day by day, with period (Today, 7, 30, 90 days) and type filters. Trips come from `/v1/trips`; the backend stores no `TRIP_START`/`TRIP_END` events.
- `(timeline)/[id]` — trip detail with route map (native only), addresses, statistics, expenses and classification (business, personal, commute, unclassified).

## Reports

- `(reports)/` — hub: period filter, four fleet totals with change against the previous window, chosen event-type counts, a needs-attention list, and the preset catalogue.
- `(reports)/preset/[id]` — run a ready-made report for a period and share it as CSV.
- `(reports)/saved` and `(reports)/report/[id]` — reports built in the web app, run here and shared as CSV.
- `(reports)/fuel` — fleet consumption per day and per vehicle, with cost when the backend has prices.
- `(reports)/fuel-events` — fills and drains for the period.
- `(reports)/driving` — fleet eco score, components sorted worst first, and rankings by driver and vehicle.

## Settings

- `(settings)/` — menu with the signed-in user, account links, appearance, units and language pickers, the version, and sign out (labelled "Leave demo" in demo builds).
- `(settings)/profile` — account details, all read-only.
- `(settings)/notifications` — one switch per category for in-app and email. Switches save immediately; there is no Save button.

## States

Lists and detail screens show skeleton placeholders shaped like the coming rows, never a bare centred spinner. Empty screens show an icon, a message and a suggested action. Errors show a message with retry; pull-to-refresh always attempts the network. Offline shows an ink banner over every screen including sign-in, with the last cached data beneath it. The query cache is written to disk and restored on cold start, capped at one day. There is no write queue: a change made offline fails and is not retried.

## Source files

- `apps/mobile/docs/SCREENS.md`
- `apps/mobile/app/(app)/live/`
- `apps/mobile/app/(app)/(timeline)/`
- `apps/mobile/app/(app)/(reports)/`
- `apps/mobile/app/(app)/(settings)/`
- `apps/mobile/app/(auth)/login.tsx`

## Related

- [Mobile app overview](./overview.md)
- [Mobile app](../architecture/mobile.md)
