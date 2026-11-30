---
title: "Alert actions"
description: "Decide what an event type does when it happens: who is told, what the alert says and through which channels."
sidebar_position: 19
---

# Alert actions

Detection decides whether an event fires; the actions of an event type decide
whether it becomes an alert and where it goes. Without an action, an event
never reaches the alerts panel. Actions live on the **Alerts** tab of an event
type in Event setup: open the type in the table and switch to the tab. The old
Alert rules page is gone and its address leads to Event setup.

## Creating an action

One form holds the whole action:

- Name, and when it fires: on the event or its start (the default), on its end,
  or on both.
- Alert text, optional. Placeholders `{unit}`, `{driver}`, `{value}`,
  `{location}`, `{time}` and `{event}` are filled in from the event, and the
  form previews the sentence. Empty keeps the standard text.
- Severity, or empty to inherit the event's own severity.
- Scope: vehicles and groups as a union, narrowed further by zones. A rule
  naming both a group and a vehicle fires for either, but only inside the
  listed zones when zones are set.
- Channels: in-app, email, webhook and push, each on or off separately.
- Quiet period in seconds between repeat alerts, 300 by default.
- Enabled switch to pause an action without deleting it.

Creating, changing and deleting an action is recorded on the event type's
timeline. Reading and editing actions needs the Manager role or above.

## Checking that an action fires

There is no test button. After saving, trigger the underlying event and
watch the alerts panel. If nothing arrives, check that the action is enabled,
that the scope covers the vehicle and zone, and that the wanted channel is
switched on.

## Channels

In-app delivery lands in the bell and the alerts panel. Email needs mail
configured on the server; webhook needs an endpoint under integrations;
push needs the phone app. A channel switched on but never arriving means
its prerequisite is missing, not that the action is broken.

## Source files

- `apps/frontend/src/app/dashboard/admin/events/types/actions/ActionsPanel.tsx`
- `apps/frontend/src/app/dashboard/admin/events/types/actions/ActionForm.tsx`
- `apps/frontend/src/hooks/useEventActions.ts`
- `apps/backend/src/routes/alerts/actions.ts`

## Related

- [Alerts panel](./alerts.md)
- [Event types and categories](./event-types-and-categories.md)
- [Integrations (outgoing webhooks)](./integrations.md)
