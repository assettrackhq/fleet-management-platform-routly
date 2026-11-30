---
title: "Profile and preferences"
description: "Account details, password, sessions and personal preferences."
sidebar_position: 16
---

# Profile and preferences

The profile page holds your account and everything the app remembers about
you personally. Organisation-wide settings live elsewhere.

![Profile settings: display name, role, organisation and password](/img/screens/profile.webp)

## Details

It shows your name, email address, role and organisation. You can edit your
name and your language, units and time zone here. The role and the
organisation are assigned by an administrator and cannot be changed here.

## Password

Change your password by entering the current one and choosing a new one.
The same length floor as sign-in applies: at least 8 characters. If you
signed in through single sign-on, your password lives at your identity
provider, not here.

## Sessions

The page lists your signed-in sessions with their device and time. End any
session you do not recognise, then change your password.

## Connected apps

AI agents and other apps you have allowed to act for you are listed here,
with the permissions each holds and when you connected it. An app appears
after you approve it on its consent page. Disconnect an app and its access
ends at once: its next request is refused and it has to ask you again. An app
acts with your role, never more.

## Preferences

The following are stored per person and follow you between browsers:

- Workspace order and hidden entries.
- Fleet table columns.
- Light or dark theme.
- Notification switches per category.

## Source files

- `apps/frontend/src/app/dashboard/profile/page.tsx`
- `apps/frontend/src/app/dashboard/profile/components/`
- `apps/frontend/src/hooks/useUserPreferences.ts`
- `packages/shared/src/types/users.ts`

## Related

- [Navigating the app](./navigation.md)
- [Signing in](./signing-in.md)
- [Notifications](./notifications.md)
- [Connecting AI agents](../api/agents.md)
