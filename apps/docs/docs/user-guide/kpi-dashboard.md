---
title: "KPI dashboard"
description: "Build your own board of metric cards, arrange it and start from presets."
sidebar_position: 10
---

# KPI dashboard

The KPI dashboard is a board of metric cards you compose yourself. Each card
shows one figure, such as total distance or average score, optionally split
by vehicle, driver, day or another grouping, and drawn as a number, a chart
or a table.

![The KPI dashboard: metric cards with trips, distance and trend charts](/img/screens/kpi-dashboard.webp)

## The board

A first-time user sees a starter board with a few common cards. Switch on
edit mode to change the board: add, edit, duplicate, arrange and remove
cards, then save. If the edit controls are missing, your role cannot change
the board.

The board is stored on the server, so the whole organisation sees the same
board. A board created before server boards existed is uploaded
automatically the first time you open the page.

## Adding a card

1. Open edit mode and choose to add a card.
2. Pick the metric, for example distance, fuel used or trip count.
3. Narrow it with filters: vehicles, groups, drivers and period.
4. Choose the grouping and the visualisation, and how wide the card is.
5. Save the card, then save the board.

For example: metric distance, grouped by vehicle, drawn as a bar chart,
gives the period's mileage per vehicle at a glance.

## Presets

The preset menu fills the board with a ready-made set of cards for a common
question. Loading a preset replaces the current board content, so save any
card you want to keep first.

## Source files

- `apps/frontend/src/app/dashboard/kpi/page.tsx`
- `apps/frontend/src/app/dashboard/kpi/components/CardBuilder/`
- `apps/frontend/src/app/dashboard/kpi/components/PresetMenu.tsx`
- `apps/frontend/src/app/dashboard/kpi/starterBoard.ts`
- `apps/frontend/src/app/dashboard/kpi/useEditMode.ts`

## Related

- [Reports](./reports.md)
