---
title: "Navigating the app"
description: "The sidebar, the phone bottom bar, the command palette, workspace customisation, language and theme."
sidebar_position: 2
---

# Navigating the app

![The app chrome: workspace sidebar, fleet list and live map](/img/screens/live-map.webp)

## Layout

The sidebar has two sections. The workspace holds everyday work: map, trips,
fuel, alerts panel, maintenance, KPI dashboard, reports and Eco-Driving. Setup
holds configuration: vehicles, drivers, zones, event types, alert rules,
access, integrations and API keys.

You only see entries your role allows. The whole Setup section needs the
admin role; the workspace has no role floor. An entry also disappears when
its module is switched off in the organisation settings.

## On a phone-sized screen

A bottom bar replaces the sidebar and holds four destinations: map, trips,
fuel and the alerts panel. Everything else stays in the sidebar, opened
through the menu button. The four are fixed; you cannot change them.

## Command palette

The command palette jumps to a vehicle, a driver or a page without using the
sidebar. Results are grouped into vehicles, drivers and pages, and each
vehicle result shows its plate or group so you can tell namesakes apart.

## Customising your workspace

You can reorder workspace entries and hide the ones you never open. The
editor is in the sidebar area. Your order and hidden entries are saved to
your personal preferences, so they follow you between browsers. You can
reset them back to the default at any time.

## Language and theme

The app comes in English and Russian; switch it next to the sign-in form or
in your workspace. You can also switch between a light and a dark theme.
Dates, numbers and units follow your preferences and your language.

## The bell

The bell in the top bar shows your unread notification count. Opening it
lists recent notifications; you can mark one or all of them as read there.

## Source files

- `apps/frontend/src/components/layout/`
- `apps/frontend/src/components/layout/navItems/entries.ts`
- `apps/frontend/src/components/layout/navItems/visibility.ts`
- `apps/frontend/src/components/command/types.ts`
- `apps/frontend/src/components/layout/BottomNav.tsx`
- `apps/frontend/src/components/layout/WorkspaceEditor.tsx`
- `apps/frontend/src/hooks/useTheme.ts`
- `apps/frontend/src/hooks/useModules.ts`

## Related

- [Profile and preferences](./profile.md)
- [Organisation settings](./settings.md)
