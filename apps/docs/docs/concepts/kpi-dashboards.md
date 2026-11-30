---
title: "KPI dashboards"
description: "Cards, visualisations, presets and per-user layouts on the KPI board."
sidebar_position: 18
---

# KPI dashboards

The KPI board is a grid of cards. A `KpiCard` is owned by the organisation: title, config, position, and an active flag. Position sets the default order; `isActive` false hides the card fleet-wide without deleting it.

## Cards

A card config holds the metric, filters, grouping, visualisation type, and width. The builder writes the config; the board renders it. Cards read through the same metric and filter types as reports (`packages/shared/src/types/reports.ts`).

## Visualisations

Available types: single number, sparkline, vertical bars, horizontal bars, stacked bars, scatter plot, and data table. The visualisation fits the metric: a total suits a single number, a trend suits a sparkline, a breakdown suits bars.

## Presets and starter board

A new organisation starts from a starter board seeded as presets. Applying a preset copies its card definitions; later edits do not affect the preset.

## Layout

The organisation owns the card definitions and their default order. Each person arranges their own board: positions live in `UserPreferences.kpiLayout`. Edit mode on the page drags cards; leaving edit mode saves the personal arrangement.

## Data source and limits

Cards query the same metric engine as reports, with the same 90 day range limit (`MAX_DATE_RANGE_DAYS`).

## Source files

- `apps/backend/prisma/schema.prisma`: model `KpiCard`
- `apps/backend/src/routes/kpi-cards/index.ts`: cards and `/layout`
- `apps/backend/src/routes/users/index.ts`: per-user page layouts
- `packages/shared/src/types/reports.ts`: metric and filter types shared with reports
- `packages/shared/src/limits.ts`: `MAX_DATE_RANGE_DAYS`

## Related

- [Reports](./reports.md)
- [KPI dashboard](../user-guide/kpi-dashboard.md)
