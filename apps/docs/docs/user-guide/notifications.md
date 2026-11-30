---
title: "Notifications"
description: "The bell, per-category preferences and email delivery."
sidebar_position: 9
---

# Notifications

Notifications tell you that something happened. Alerts are what the rules
caught; notifications are the taps on the shoulder that reach you.

![The notifications panel with unread items and mark-all-read](/img/screens/notifications.webp)

## The bell

The bell in the top bar carries the unread count. Opening it lists recent
notifications with their time and subject. You can mark one notification as
read, or mark all of them as read at once.

## Preferences

The notification settings list one switch per category:

| Category | Covers |
|---|---|
| Speeding | Speed limit violations |
| Harsh | Harsh driving events |
| Idle | Long idling |
| Geofence | Zone entries, exits and dwell |
| Trip | Trip detection |
| Maintenance | Service due and overdue |
| Fuel | Fills and suspicious drains |

Switches are stored in your personal preferences and apply to in-app
delivery. Email delivery additionally needs mail configured on the server;
if no email ever arrives, ask your administrator whether the server can
send mail at all.

## Source files

- `apps/frontend/src/components/layout/NotificationDropdown.tsx`
- `apps/frontend/src/components/layout/NotificationItem.tsx`
- `apps/frontend/src/app/dashboard/settings/components/NotificationSettings.tsx`
- `apps/frontend/src/hooks/useNotifications.ts`

## Related

- [Alerts panel](./alerts.md)
- [Alert rules](./alert-rules.md)
- [Profile and preferences](./profile.md)
