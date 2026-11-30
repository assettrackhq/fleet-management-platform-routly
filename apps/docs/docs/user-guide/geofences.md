---
title: "Geofences (zones)"
description: "Draw and manage zones, set categories and dwell rules, review zone events."
sidebar_position: 14
---

# Geofences (zones)

Zones are named areas on the map: depots, customer sites, fuel stations,
no-go areas and the like. The fleet records entries, exits and long stays
per zone. This page needs the admin role and the geofences module switched
on.

![The zones table: type, category, speed limit and alert behaviour per zone](/img/screens/geofences.webp)

## Drawing

Create a zone by drawing it on the map in steps: pick the type, draw the
shape, then fill in the details. A zone is either a polygon or a circle.
Polygons are edited vertex by vertex; circles by centre and radius. The
editor shows a preview while you draw.

## Properties

Each zone carries:

- Name and an optional description.
- Category, such as depot, customer, fuel station or no-go zone.
- Colour, used for the zone on the map.
- Speed limit inside the zone, if any.
- Entry and exit alerts, each on or off separately.
- Minimum and maximum dwell in minutes, from 1 to 1440. Blank means unset.
- Whether it applies to all vehicles or only some.

## Zone events

Opening a zone shows its entries, exits and dwell events. That history is
the place to check a disputed visit or a dwell alert before calling the
driver.

## Using zones in rules

Alert rules can narrow their scope to zones, so a rule fires only inside
(or outside) the listed areas. Detection comes from the zone settings
above; the rule decides who is told.

## Source files

- `apps/frontend/src/app/dashboard/geofences/page.tsx`
- `apps/frontend/src/app/dashboard/geofences/[id]/`
- `apps/frontend/src/app/dashboard/geofences/components/GeofenceEditor/`
- `apps/frontend/src/app/dashboard/geofences/components/GeofenceModal/`
- `apps/frontend/src/hooks/useGeofences.ts`

## Related

- [Alert rules](./alert-rules.md)
