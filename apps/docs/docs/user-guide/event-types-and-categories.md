---
title: "Event types and categories"
description: "Configure which events exist and when they fire."
sidebar_position: 18
---

# Event types and categories

Event types define what the fleet detects: speeding, harsh braking, zone
entry, long idling and the rest. Categories group types so the lists stay
readable. This area is under Setup, so it needs the admin role.

![Event types with trigger, severity and penalty per type](/img/screens/event-types-and-categories.webp)

## Categories

Create a category with a name, and use it to group related types. Rename a
category when its meaning drifts; the types inside it keep working.

## Event types

Each type names the trigger and its parameters: what is measured and the
threshold that fires it. It also carries a severity and an appearance: the
colour and icon used for it in lists, on the map and in reports.

1. Open the event types page and choose to add a type.
2. Pick the trigger and fill in its parameters.
3. Set the severity, or leave it empty to inherit the rule's severity later.
4. Choose the colour and icon, then save.

### Eco-driving types are violations

A type whose domain is Eco-driving is a driving violation: each time it fires
it appears in the violations table and counts in the driver and unit rankings
and the Driving Score. Its weight follows its severity (low 1, medium 2, high
3, critical 5). A stateful type scores once per interval, a point type once per
event. Types a calculator owns, such as speeding and harsh braking, keep the
tiers and weights of that calculator.

Deactivating a type stops new events of it without deleting history.

## Per-vehicle overrides

One vehicle can differ from the fleet: open it under Setup, then Vehicles,
and use its events tab to turn types on or off or to change thresholds for
that vehicle only.

## Source files

- `apps/frontend/src/app/dashboard/admin/events/`
- `apps/frontend/src/hooks/useEventTypes.ts`
- `apps/frontend/src/hooks/useEventTypes.ts`
- `apps/frontend/src/lib/eventAppearance.ts`

## Related

- [Alert rules](./alert-rules.md)
- [Managing vehicles and groups](./managing-vehicles-and-groups.md)
