---
title: "Drivers and assignments"
description: "Driver records, how a driver is attached to a vehicle (key identification or manual) and how history is kept."
sidebar_position: 11
---

# Drivers and assignments

A `Driver` is a person who drives. An assignment attaches a driver to a vehicle for a span of time. A vehicle's driver now is its open `DriverAssignment` (no `ended_at`); the rows keep the history, so a trip last Tuesday attributes to whoever was assigned then. The database refuses overlapping spans for one vehicle and for one driver, so a driver is on one vehicle at a time. The API's `driverId` and `driver` fields are read from the open row, and setting `driverId` on a vehicle opens a `MANUAL` assignment starting now.

## Driver record

`Driver` holds the name, contact details, licence data, and driver keys (iButton or RFID codes). Key codes identify the driver from telemetry; they are matched during ingest.

## Assignments

A vehicle has at most one open assignment, enforced by a partial unique index (a plain unique on nullable `endedAt` would allow any number of open rows). `AssignmentSource` is `DEVICE_KEY` (opened by a key code in telemetry) or `MANUAL` (entered by a person). History is the sequence of `startedAt` and `endedAt` spans. Closing an assignment sets `endedAt`; opening one closes the current one first.

## Automatic identification

During ingest, a driver key in the message is resolved to a driver (`DriverIdentificationService`). A recognised key opens a `DEVICE_KEY` assignment and closes the previous one. A manual assignment always overrides a device one.

## Where drivers show up

- Trips carry the driver assigned at the time.
- Events record the driver when one is assigned.
- Activities store `driverId` from the assignment span.
- Eco-driving rankings and driver-grouped reports aggregate by driver.

Driver-scoped calculation types (`services/calculators/driver/`) support the per-driver views.

## Source files

- `apps/backend/prisma/schema.prisma`: `Driver`, `DriverAssignment`, enum `AssignmentSource`
- `apps/backend/src/services/drivers/DriverAssignmentService.ts`: open and close assignments
- `apps/backend/src/services/drivers/DriverIdentificationService.ts`: iButton and RFID keys to drivers
- `apps/backend/src/routes/drivers/`: drivers, assignments, vehicles
- `apps/backend/src/routes/vehicles/driver.ts`: driver of a vehicle
- `apps/backend/src/test/integration/driverAssignments.test.ts`: rules proven by tests

## Related

- [Driving Score and Efficiency](./driving-score.md)
- [Drivers](../user-guide/drivers.md)
- [Trips](./trips.md)
