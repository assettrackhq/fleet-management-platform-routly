---
title: "Trips and the logbook"
description: "Browse and filter trips, classify them, add expenses, see a trip on the map and export."
sidebar_position: 6
---

# Trips and the logbook

Trips are the detected drives between stops. The logbook lists them newest
first, fifty at a time, loading more as you scroll.

![The trip logbook: detected drives with distance, duration and type](/img/screens/trips.webp)

## The list

Filter the list by period, by vehicle and by trip type. Each row shows the
start and end time and address, distance, duration and the driver when one
is assigned. Totals for the current filter sit above the list.

The filter is part of the page address, so a filtered logbook can be shared
as a link and export uses exactly the same filter.

## Trip detail

Opening a trip shows its route on the map with stops, the start and end
addresses, the driver, and the trip's fuel and driving-style figures where
available.

## Classifying trips

Each trip carries a type, such as business, personal or commute. Change it
with the type control on the row. Reports and tax exports group by this
type, so classify regularly instead of once a year.

## Expenses

Trips can carry expenses such as tolls, parking, fuel and meals. Add them on
the trip detail page with the amount and a note. They appear in trip exports.

## Export

The export buttons download the current filter as a spreadsheet or as a
comma-separated file. Large periods produce large files; narrow the period
or the vehicle filter first.

## Source files

- `apps/frontend/src/app/dashboard/trips/page.tsx`
- `apps/frontend/src/app/dashboard/trips/components/`
- `apps/frontend/src/app/dashboard/trips/[id]/`
- `apps/frontend/src/hooks/useTrips.ts`

## Related

- [Reports](./reports.md)
- [Vehicle detail](./vehicle-detail.md)
