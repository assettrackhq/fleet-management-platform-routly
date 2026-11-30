---
title: "Vehicle detail"
description: "One vehicle: where it is, what it is doing, what needs attention, and every tab about it under one period."
sidebar_position: 4
---

# Vehicle detail

Open any vehicle from the map or the fleet table to reach its page. One
screen answers three questions: where it is, what it is doing, and what is
wrong with it. Everything below the header follows one period, which is kept
in the address together with the open tab, so a link opens the same view.

![A vehicle detail page: live status cards, position map and counters](/img/screens/vehicle-detail.webp)

## Header and status line

The header names the vehicle, its plate and its class (a trailer is marked as
one), and says what it is doing and for how long: "Moving for 23 min",
"Parked for 2 h". Under it are the base, the driver and when the tracker last
reported. The actions on the right send a command, change the driver, edit
the vehicle and open it on the fleet map.

## Needs attention

A strip under the header appears only when something needs a look: an
overdue or soon-due service, unread alerts, a tracker that has gone quiet, a
fuel drain in the period. Each item opens the tab that explains it.

## The Now column

Beside every tab (above it on narrow screens) sits the live column: a small
map with the period's track and the vehicle's position, the live values
(speed, fuel, ignition, last report, last event) and the odometer and
engine-hours counters. The map opens full screen or on the fleet map.

## Period and tabs

Pick **Today**, **Last 7 days**, **Last 30 days** or any range. The tabs are:

- **Overview** — the period's figures (distance, time moving, idling or, for
  a trailer, parked, trips, fuel used and L/100 km, speeding), the day
  timeline, the vehicle's registry data, upcoming maintenance and recent
  alerts. Each figure opens its tab. You can rearrange the blocks.
- **Trips** — the period's trips with their totals; a row opens the trip.
- **Events** — the vehicle's events and alerts in one journal.
- **Fuel** — fuel level, fills and drains (vehicles with a fuel sensor only).
- **Driving** — the driving score, its criteria and the violations
  (powered vehicles only).
- **Data** — what the tracker sends; see below.
- **Maintenance** — this vehicle's service plans and history. A new plan
  created here is for this vehicle already.
- **Device** — the tracker: type, protocol, identifier, provider, phone,
  last message, sensor setup, and remote commands.

## Day timeline

The timeline draws the day as one 24-hour bar of moving, idling and parked
intervals, with a list under it: time, what happened, where, how long and how
far. Hovering a row lights that stretch of the track on the map. For a period
longer than one day, pick the day to show.

## Data

- **Sensors now** — every named sensor with its value, unit, when it last
  changed and which tracker parameter it comes from. A value that has not
  been updated for a while is greyed out. Search narrows the list.
- **Charts** — pick up to eight sensors to draw on one shared time axis.
  A period longer than 31 days shows its last 31 days, and says so.
- **Last message parameters** (managers and above) — every raw parameter of
  the latest message, searchable, with **Copy JSON**.
- **Message log** (managers and above) — the raw messages: time,
  coordinates, speed, course, ignition (not for trailers), satellites, plus
  any parameters you add as columns. Up to five conditions such as
  `speed > 80` filter it; **Show more** loads the next page; the pin on a
  row shows that point on the map; **CSV** downloads the rows loaded so far.
  A period longer than 7 days shows its last 7 days.

## Commands

If your tracker supports remote commands, the Device tab and the header send
one. Sending a command needs an elevated role, and the page refuses commands
the device reports as unsafe in its current state.

## Source files

- `apps/frontend/src/app/dashboard/vehicles/[id]/VehicleView.tsx`
- `apps/frontend/src/app/dashboard/vehicles/[id]/header/`
- `apps/frontend/src/app/dashboard/vehicles/[id]/attention/`
- `apps/frontend/src/app/dashboard/vehicles/[id]/now/`
- `apps/frontend/src/components/vehicle/overview/`
- `apps/frontend/src/app/dashboard/vehicles/[id]/tabs/`

## Related

- [Live map and fleet list](./live-map.md)
- [Trips and the logbook](./trips.md)
- [Maintenance](./maintenance.md)
