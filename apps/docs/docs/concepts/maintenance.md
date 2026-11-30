---
title: "Maintenance"
description: "Service plans by distance, engine time or days, due status and reminders."
sidebar_position: 14
---

# Maintenance

A maintenance plan watches one vehicle against up to three intervals: metres, engine seconds, and days. Logging a service record resets the origin the remaining amounts are measured from.

## Plans

A plan belongs to a vehicle and holds intervals in metres, engine seconds, and days, each optional. Each interval has a lead amount warning before it: an explicit value or one tenth of the interval by default (`DEFAULT_LEAD_FRACTION` 0.1), far enough ahead to book a garage on a 15000 km oil change.

A trailer has no engine to count hours on, so an engine-time interval on an unpowered asset is refused. Creating one plan for many vehicles reports each vehicle separately: the ones that took the plan and the ones that did not, with the reason.

## Origin

Each interval is measured from an origin: the readings at the last service.

- A new plan starts from the vehicle's current readings, not from zero, and its calendar starts at creation. A 10000 km plan added to a truck at 90000 km is due at 100000. The form can state when the last service was instead.
- Once the plan has records, the origin is derived from them: the calendar from the latest record, each counter from the latest record that carries a reading for it. It is recomputed in the same transaction whenever a record is created, edited or deleted, so it cannot drift from the log, and deleting the last record returns the plan to where it started.
- For the same reason the origin of a plan with records cannot be edited by hand; the request answers 409.

## Status

`MaintenanceStatus` is `OK`, `DUE_SOON`, or `OVERDUE`. Remaining is interval minus used since the origin; zero or negative is `OVERDUE`, within the lead amount is `DUE_SOON`, otherwise `OK`. The worst leg across the configured intervals decides the plan status.

Two cases are reported instead of guessed:

- **No reading.** A missing accumulator row is not a reading of zero. A leg without a reading (`hasReading: false`) takes no part in the status.
- **Reading behind the origin.** After a recalibration or a tracker swap the counter can read less than the origin. The leg is flagged (`readingBehindOrigin`) so the calibration gets checked, rather than showing as comfortably OK.

## Records

A `MaintenanceRecord` stores what was done, when, and by whom, and moves the origin of its plan. Records are kept when their author leaves: the work still happened.

A record may list items, each a part or labour. Its cost is the sum of the items when there are any, otherwise an amount typed by hand, and the total is stored by the server. Each record keeps its own currency; totals are kept per currency and never added across them.

Receipts and work orders attach to a record, up to ten files of 10 MB each, recognised by content rather than extension. They are stored outside the public `/uploads` tree (`STORAGE_DIR`) and served only through a route that checks access to the vehicle.

## Who may write

Anyone who can see the vehicle can read its plans and log work on it: the person at the vehicle is often a driver with a phone. A `USER` edits and deletes only their own records, so nobody rewrites someone else's work or moves a plan's origin with it. Plans, bulk operations and other people's records need `MANAGER` or above.

## Readings

Odometer metres and engine seconds come from the accumulators, not from raw telemetry. See the odometer page. A vehicle with no readings cannot go overdue on distance or time legs.

## Reminders

The maintenance scheduler timer selects due and due-soon plans and sends reminders, by email where an address is configured. Repeats are avoided by recording what was already sent. Delivery uses the same SMTP settings as notifications.

A reminder goes only to users who can see the plan's vehicle. The same threshold crossing is raised as a `MAINTENANCE_DUE` or `MAINTENANCE_OVERDUE` event, so an alert rule can forward it.

The same timer watches document dates: vehicle insurance and inspection, and driver licences. There are two bands, expiring within 30 days and expired, and each is announced once per document and date. Vehicle documents go to whoever can see the vehicle; driver documents to unrestricted roles.

## Module switch

Maintenance is a toggleable module. Switching it off hides the screens; the plans and records stay stored. See the modules page.

## Source files

- `apps/backend/prisma/schema.prisma`: `MaintenancePlan`, `MaintenanceRecord`, enum `MaintenanceStatus`
- `apps/backend/src/services/maintenance/MaintenanceService.ts`: plans and records
- `apps/backend/scripts/lib/maintenanceDue.ts`: due calculation, lead fraction 0.1
- `apps/backend/src/services/maintenance/readings.ts`: odometer and engine hour readings
- `apps/backend/src/services/maintenance/reminders.ts`: reminder selection
- `apps/backend/src/plugins/maintenanceScheduler.ts`: timer and email delivery
- `apps/backend/src/routes/maintenance/`: plans and records API

## Related

- [Odometer and engine hours](./odometer-and-engine-hours.md)
- [Modules, settings and branding](./modules-and-settings.md)
- [Maintenance](../user-guide/maintenance.md)
