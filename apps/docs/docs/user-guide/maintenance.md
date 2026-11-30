---
title: "Maintenance"
description: "Create service plans, see what is due and log completed services."
sidebar_position: 15
---

# Maintenance

Maintenance tracks service plans per vehicle: what is due, what is overdue
and what was done. This page needs the maintenance module switched on;
creating plans needs an elevated role.

![Service plans with due distances, intervals and overdue flags](/img/screens/maintenance.webp)

## Plans

A plan names the service, the vehicle and at least one interval: kilometres,
engine hours, days, or any combination. An empty interval field means that
clock does not apply, not zero. Editing a plan changes what counts as due
from now on; it does not rewrite history.

## Due list

Each plan shows its state in one line: due in a distance or time, or
overdue by it. Three filters narrow the list: all plans, plans needing
attention, and overdue plans, each with its count. Sort to bring the most
urgent to the top.

## Completing a service

Choose to complete a plan and record what was done. Completing resets the
plan's clocks, so the next due date counts from the completion, not from
the old deadline. The completion stays in the history tab with its date
and note.

## History

The history tab lists past services per vehicle. Use it to prove a service
happened and to see the real intervals a vehicle achieves, which is the
input for tuning the plan.

## Source files

- `apps/frontend/src/app/dashboard/maintenance/page.tsx`
- `apps/frontend/src/app/dashboard/maintenance/components/`
- `apps/frontend/src/lib/dueText.ts`
- `apps/frontend/src/hooks/useMaintenance.ts`

## Related

- [Vehicle detail](./vehicle-detail.md)
