---
title: "Live map and fleet list"
description: "See where every vehicle is, filter and sort the fleet, and open a vehicle."
sidebar_position: 3
---

# Live map and fleet list

The dashboard — `Live` in the sidebar — is the first page after sign-in. It
shows the fleet three ways: a map with one marker per vehicle, a `Units` table
with one row per vehicle, and a `Drivers` table with one row per driver. A
toggle switches between the three views.

![The live map: the seeded demo fleet clustered around Warsaw, with the vehicle list beside it](/img/screens/live-map.webp)

## What you see

Each marker is coloured by the vehicle's status: moving, parked, idle or
offline. A summary strip above counts how many vehicles are in each status.
The table shows the same fleet as rows with sortable columns; choosing a row
highlights the vehicle on the map.

Trailers and other unpowered assets only ever show moving, parked or offline.
They never show idle, because idle needs an engine signal they do not send.

## Finding vehicles

- Search by name or plate.
- Filter by group.
- Filter by status.
- Sort by any column.
- Pick which columns the table shows with the column picker. Your column
  choices are remembered.

Opening a row takes you to that vehicle's detail page.

![Picking a vehicle from the list flies the map down to its marker](/img/screens/vehicle-fly-to.webp)

## Map controls

You can switch the basemap style, zoom to fit the whole fleet, and open a
popup on any marker for the vehicle's current state. The popup links to the
vehicle detail page.

## Refresh and freshness

Positions refresh about every 15 seconds while the page is open; there is no
manual refresh button to press. A vehicle shows offline when it has been
silent for longer than the threshold your administrator set in the
organisation settings.

The list shows at most 500 vehicles. If your fleet is larger, narrow it with
search or the group filter.

## Source files

- `apps/frontend/src/app/dashboard/page.tsx`
- `apps/frontend/src/app/dashboard/components/FleetMapView.tsx`
- `apps/frontend/src/app/dashboard/components/fleet-table/`
- `apps/frontend/src/app/dashboard/components/driverPivot/`
- `apps/frontend/src/app/dashboard/components/FleetSummary.tsx`
- `apps/frontend/src/app/dashboard/components/GroupFilter.tsx`
- `apps/frontend/src/app/dashboard/components/ViewModeToggle.tsx`
- `apps/frontend/src/hooks/useFleetLive.ts`

## Related

- [Vehicle detail](./vehicle-detail.md)
- [Organisation settings](./settings.md)
