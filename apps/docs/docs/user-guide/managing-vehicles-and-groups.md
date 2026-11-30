---
title: "Managing vehicles and groups"
description: "Add and edit vehicles, configure the tracker and sensors, set calibration and event overrides, organise groups."
sidebar_position: 5
---

# Managing vehicles and groups

This area is under Setup, so it needs the admin role. Everything here
changes the whole fleet's data: add vehicles carefully and check the tracker
identifier twice.

![Vehicle management: the fleet table with tracker, group and actions](/img/screens/managing-vehicles.webp)

## Adding a vehicle

1. Open Setup, then Vehicles, and choose the add button.
2. Fill in the name and plate, pick the asset class and the group.
3. Enter the tracker identifier exactly as it is on the device. A vehicle
   only receives data when this identifier matches what the tracker sends.

The list supports search and paging. The edit button opens the same form.

## The vehicle tabs

The vehicle form is split into tabs:

- General: name, plate, asset class, group and whether the vehicle is active.
- Technical: registration, make, model, year and similar fixed details. All
  optional, used for identification in reports.
- Tracker: the device identifier and its preset. A preset fills in the
  expected parameters for a known tracker model.
- Calibration: correction tables for analog sensors, such as fuel level
  against voltage. A preview shows the parsed values before you save.
- Events: per-vehicle overrides for event detection, see below.
- Assignments: manual driver assignment and the assignment history.

## Tracker presets and sensors

Applying a preset sets the parameter mapping for that tracker model. The sensor preview parses a recent message with your current
settings, so you can see a calibration mistake before it corrupts history.

## Event overrides

The events tab turns individual event types on or off for this vehicle and
changes their thresholds. An override here wins over the fleet-wide
threshold. Use it for vehicles that are genuinely different, not to silence
a noisy rule: noisy rules are fixed under alert rules.

## Groups

Groups organise the fleet into a tree, such as depots or regions. The group
editor creates, renames, moves and deletes groups. Moving a vehicle is
dragging it to another group.

Access grants and alert rules can target a group, and a grant on a group
covers the vehicles below it. Deleting a group does not
delete its vehicles; move them first.

## Source files

- `apps/frontend/src/app/dashboard/vehicles/manage/page.tsx`
- `apps/frontend/src/app/dashboard/vehicles/manage/panel/`
- `apps/frontend/src/app/dashboard/vehicles/groups/`

## Related

- [Drivers](./drivers.md)
- [Alert rules](./alert-rules.md)
- [Access: users and grants](./access-grants.md)
