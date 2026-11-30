---
title: "Alerts panel"
description: "Review, filter, acknowledge and resolve alerts."
sidebar_position: 8
---

# Alerts panel

The alerts panel is the list of things the fleet's rules caught. It has two
tabs: open alerts, which is everything not yet resolved, and resolved
alerts. Each row shows the severity, the vehicle, the event type and when it
fired. The list refreshes on its own while you watch it.

![The alerts panel: open alerts with severity, vehicle and delivery state](/img/screens/alerts.webp)

## What is listed

Only alerts raised by an alert rule appear here, newest first. Acknowledging
does not close an alert; it marks who has seen it. Resolving closes it and
moves it to the resolved tab.

## Filtering

Narrow the list by status, severity, vehicle, event type and period. A
separate switch shows only unseen alerts. The filter is part of the page
address, so a filtered view can be shared as a link.

## Acting on alerts

Tick one or more rows and a bar appears above the table. It offers exactly
the actions that make sense for the selection: acknowledge for new rows,
resolve for open ones, and clearing the selection. There is no bulk action
on the resolved tab beyond clearing.

## Where alerts come from

An alert exists only when a rule matched. Rules decide which events become
alerts, who is told and through which channel. If the panel is empty, either
nothing happened or no rule covers it.

## Source files

- `apps/frontend/src/app/dashboard/alerts/page.tsx`
- `apps/frontend/src/app/dashboard/alerts/components/`
- `apps/frontend/src/app/dashboard/alerts/selection.ts`
- `apps/frontend/src/hooks/useAlerts.ts`

## Related

- [Alert rules](./alert-rules.md)
- [Notifications](./notifications.md)
