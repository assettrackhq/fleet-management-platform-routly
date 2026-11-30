---
title: "Eco-Driving"
description: "Driving scores by driver and vehicle, the violation log and map, and the efficiency breakdown."
sidebar_position: 12
---

# Eco-Driving

Eco-Driving scores the fleet from 0 to 100. The page opens on the last
7 days. If the module is switched off in the organisation settings, this
page disappears from the navigation.

![Eco-Driving: fleet score, breakdown radar and trend](/img/screens/eco-driving.webp)

## Filters and tabs

One filter card holds the period, vehicles and drivers for every tab, plus
the open tab's own fields. The filters and the open tab live in the address,
so a link opens the same view.

- **Drivers** and **Vehicles** rank by score, worst first. Key figures sit
  on top: the average score and how it moved across the period, trips and
  distance, violations per 100 km, and the criterion that cost the most
  points. The criteria filter rescores everything with only the criteria
  you pick. Click a name to open its violations.
- **Violations** shows the violation log with a map of where they happened.
  Filter by criterion, severity and minimum magnitude; choose the log's
  columns from **Columns**. A row opens its trip in the player.
- **Efficiency** shows the fleet's efficiency score, the component
  breakdown, the trend and both rankings.

A missing score shows a dash, which means there was not enough driving data,
not that the driving was bad.

## Arranging the page

**Customize** lets you move, resize and hide the blocks of the open tab, the
same way as on the fuel overview. Drivers and Vehicles share one
arrangement; Violations and Efficiency each have their own. Switching tabs
while arranging drops the unsaved changes. On a phone the blocks stack.

**Export** downloads what the tab shows as CSV, XLSX or PDF. Admins also
see **Scoring settings**.

## Improving a score

Pick the lowest-ranked driver or vehicle, read which component is worst,
and address that behaviour first. Re-check the trend after a few weeks; a
single week is noise.

## Source files

- `apps/frontend/src/app/dashboard/eco-driving/page.tsx`
- `apps/frontend/src/app/dashboard/eco-driving/driving/`
- `apps/frontend/src/app/dashboard/eco-driving/components/`
- `apps/frontend/src/hooks/useDriving.ts`
- `apps/frontend/src/hooks/useEcoDriving.ts`

## Related

- [Drivers](./drivers.md)
- [Trips and the logbook](./trips.md)
