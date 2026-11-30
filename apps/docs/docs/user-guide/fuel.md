---
title: "Fuel"
description: "Fuel overview, daily consumption, fills and drains, vehicle detail and data quality."
sidebar_position: 7
---

# Fuel

The fuel section shows what the fleet burned, where it was filled and where
the figures cannot be trusted. If the module is switched off in the
organisation settings, this section disappears from the navigation.

![Fuel analytics: consumption by day, fills and drains, top consumers](/img/screens/fuel.webp)

## Overview

Pick a period and optionally narrow it to one vehicle, group or driver. The
page answers the same question three ways: total figures for the period,
a daily chart, and a ranking of the top consumers. A separate panel lists
the most recent fuel events.

Figures can be grouped by vehicle or by day. Grouping only changes the
presentation; the underlying period stays the same.

## Fuel events

The events pages list fills and drains with their time, vehicle and volume.
A drain far larger than the vehicle's normal consumption deserves a look:
open the vehicle and compare it with the trips around the same time.

## Per vehicle

The per-vehicle pages show one vehicle's consumption charts for the period.
A quality badge sits next to figures built on thin data, such as long gaps
in messages or missing calibration. Poor quality means the sensor setup
needs attention, not that the vehicle burned that exact amount: check the
tracker parameters and the fuel calibration first.

## Cost

Money figures use the price per litre and the currency from the organisation
settings. Change them there and every fuel cost updates.

## Export

The overview can be downloaded with the current filter applied. Narrow the
period first if the file gets too large.

## Source files

- `apps/frontend/src/app/dashboard/fuel/page.tsx`
- `apps/frontend/src/app/dashboard/fuel/components/`
- `apps/frontend/src/app/dashboard/fuel/events/`
- `apps/frontend/src/app/dashboard/fuel/vehicles/`
- `apps/frontend/src/hooks/useFuel.ts`

## Related

- [Organisation settings](./settings.md)
- [Managing vehicles and groups](./managing-vehicles-and-groups.md)
