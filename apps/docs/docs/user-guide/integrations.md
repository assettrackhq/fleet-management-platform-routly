---
title: "Integrations (outgoing webhooks)"
description: "Subscribe your own endpoint to platform events."
sidebar_position: 21
---

# Integrations (outgoing webhooks)

Webhooks forward platform events to an address you own, so your own systems
can react: a dispatch board, a maintenance queue, a chat channel. This page
needs an elevated role and lives under Setup.

![Outgoing webhooks with destination, events and delivery actions](/img/screens/integrations.webp)

## Adding an endpoint

1. Choose the add button and enter the destination address.
2. Pick which events it receives.
3. Save. The endpoint starts enabled.

Each endpoint has a secret used to sign deliveries. You can rotate it; the
new value is shown once, so copy it immediately.

## Deliveries

Open the deliveries for an endpoint to see each attempt and its status.
A failing endpoint keeps its history, so you can see whether the problem is
on your side or in the address. The test button sends a single trial
delivery without waiting for a real event.

Disable an endpoint to pause it without deleting it. Deleting removes the
endpoint and stops all its deliveries.

## Source files

- `apps/frontend/src/app/dashboard/admin/webhooks/page.tsx`
- `apps/frontend/src/app/dashboard/admin/webhooks/hooks.ts`
- `apps/frontend/src/hooks/useWebhooks.ts`

## Related

- [Alert rules](./alert-rules.md)
