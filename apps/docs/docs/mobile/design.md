---
title: "Mobile design rules"
description: "The phone palette, type, motion and component rules, and how they differ from the web design system."
sidebar_position: 4
---

# Mobile design rules

## Why a separate system

React Native has no DOM, no CSS custom properties and no theme swap. Where the web redefines a token per theme, the phone names a real shade and gives it a `dark:` partner. Colours live in two places that must agree: `tailwind.config.js` for classes, and `src/design/colors.ts` read through `usePalette()` for props that take a value (switch tracks, icon fills, map paint, sheet backgrounds).

## Colour and type

The rule is neutral chrome, semantic colour: bars, cards, sheets and buttons are neutrals (`surface-*` ramp, ink for the main action, `primary-600`/`primary-400` blue for links and selection). Colour appears only where it means something: vehicle status, alert severity, selection. Signals are text or a mark over a 10–15% wash of themselves, never a filled surface. Vehicle colours come from `@routly/shared` so the phone matches the web.

Type is one scale in iOS points (`text-display` 34 down to `text-micro` 11), each entry carrying its line height, multiplied by the reader's Dynamic Type setting. Controls take `min-h-` and padding, never a fixed height; column layouts ask `useLayout()` and drop to one figure per row at accessibility sizes. Figures in columns use `tabular-nums`.

## Components and layout rules

- `ScreenHeader` (native stack headers are off), 44pt `HeaderButton`, `ActionSheet`, `FilterChips`, `Skeleton` placeholders, pill `Button`, hairline `Card`, `Segmented`, square-cornered `Badge`, `StatTile`.
- Four platform tabs (Live, Timeline, Reports, Settings) drawn by `NativeTabs`, with clearance from `useTabBarClearance()`.
- Map: OpenFreeMap positron and dark, repainted into FleetSight greys; MapTiler streets when `EXPO_PUBLIC_MAPTILER_KEY` is set. Vehicles are status-coloured discs with heading arrows on moving ones only.
- Charts are three `react-native-svg` shapes: `BarSeries`, `ScoreRing`, `ComponentBars`.
- Touch target 44pt (hit slop where the drawn control is smaller); padding 16, card gap 12; radii 8 chips, 12 cards, 16 floats, 20 sheets, full for buttons and segments.

## Offline and haptics

The query cache is written to disk (`lib/queryPersister.ts`) with a one-day ceiling, and `OfflineBanner` sits over every screen because stale positions presented as live are worse than nothing. Haptics are four fire-and-forget calls in `lib/haptics.ts`: `selection()`, `impact()`, `success()` and `error()`. Motion is a 180ms opacity fade for rows and the sheet scrim, 200ms for the banner, with Reduce Motion honoured by Reanimated defaults.

## Source files

- `apps/mobile/docs/DESIGN.md`
- `apps/mobile/src/design/`
- `apps/mobile/src/components/ui/`
- `packages/tokens/tokens.json`
- `packages/tokens/build.mjs`

## Related

- [Design system](../development/design-system.md)
- [Package: @routly/tokens](../packages/tokens.md)
