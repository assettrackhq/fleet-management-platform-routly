---
title: "Alerts, rules and notifications"
description: "How an event becomes an alert, who is told through which channel, and how repeats are suppressed."
sidebar_position: 9
---

# Alerts, rules and notifications

An event becomes an alert when a rule matches it. Matching writes one `Alert` row plus one `AlertDelivery` per enabled channel. Delivery rows settle per channel, so email can succeed while push has nothing to send to.

## The flow

Event, action match, alert row, one delivery per enabled channel. `AlertPipeline` runs the match; `matching.ts` builds the dedupe key; `delivery.ts` sends per channel and `settleDeliveries` finalises the rows.

## Actions

An alert rule is an action of the event type it listens for (`EventAction`, edited on the type's Alerts tab, audited on the type's timeline). Fields: event type, when it fires (`START`, `END` or `BOTH`), an optional message template, severity override, scope by vehicles, groups, and geofences, channels, and a suppression window. The scope is three join tables (`event_action_vehicle`, `event_action_group`, `event_action_geofence`) with foreign keys and `ON DELETE CASCADE`, so deleting a vehicle, group or geofence takes it out of the rule; the API still speaks `vehicleIds`, `groupIds` and `geofenceIds`. An empty scope means the whole fleet. Vehicles and groups combine with OR: a vehicle matching either raises the alert.

## Suppression

The dedupe key is `` `{actionId}:{vehicleId}:{geofenceId}:{bucket}` ``, enforced by a unique index. The bucket is the event time divided by the rule window, so one alert stands for one window. A window of zero disables suppression: every event is its own incident. Bucket boundaries align to the epoch, not to the first event, so an incident near a boundary can produce two alerts.

## Alert lifecycle

`AlertStatus` is `NEW`, `ACKNOWLEDGED`, `RESOLVED`. Status changes go through the alerts endpoints, which check the caller's vehicle scope. The alerts panel supports bulk acknowledge and resolve.

## Channels

| Channel | Behaviour |
|---|---|
| In-app | always recorded; visible in the alerts panel |
| Email | SMTP settings; per-user category preferences; throttled per person by `NOTIFY_EMAIL_THROTTLE_SECONDS` |
| Webhook | delivered to outgoing webhook subscriptions (see webhooks page) |
| Push | device tokens per platform: `IOS`, `ANDROID`, `WEB` |

`AlertDeliveryStatus` is `PENDING`, `SENT`, `FAILED`, or `SKIPPED` (no recipient opted in or no subscription exists).

## Notifications versus alerts

`Notification` rows are the older in-app mechanism behind the bell; the API paths differ (`/v1/notifications` versus `/v1/alerts`). The bell shows notifications; the alerts panel shows alerts. New rule-based flows use alerts.

## Lifecycle alerts from calculators

Interval `onStart` and `onEnd` hooks feed the same pipeline: an interval opening or closing is matched against rules like any event.

## Source files

- `apps/backend/prisma/schema.prisma`: `EventAction`, `EventActionVehicle`, `EventActionGroup`, `EventActionGeofence`, `NotificationPreference`, `Alert`, `AlertDelivery`, `Notification`, enums `AlertStatus`, `AlertChannel`, `AlertDeliveryStatus`
- `apps/backend/src/services/alerts/AlertPipeline.ts`: events to alerts to deliveries
- `apps/backend/src/services/alerts/matching.ts`: rule matching and the dedupe key
- `apps/backend/src/services/alerts/delivery.ts`: per-channel delivery and `settleDeliveries`
- `apps/backend/src/routes/alerts/`: alerts list, detail, status changes, rules CRUD
- `apps/backend/src/services/notifications/`: in-app notifications and email
- `apps/backend/src/plugins/mailer.ts`: SMTP plugin and the shared throttle
- `apps/backend/src/services/push/index.ts`: push delivery

## Related

- [Events and event types](./events.md)
- [Outgoing webhooks](./outgoing-webhooks.md)
- [Alerts panel](../user-guide/alerts.md)
- [Alert rules](../user-guide/alert-rules.md)
- [Notifications](../user-guide/notifications.md)
