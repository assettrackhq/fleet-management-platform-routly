---
title: "Access: users and grants"
description: "Give a USER access to vehicles and groups."
sidebar_position: 20
---

# Access: users and grants

Roles decide what a person may do; grants decide which vehicles they see.
Managers and above see every vehicle in the organisation. A basic user sees
only what was granted to them, and with no grants they see an empty fleet.

![Access control: picking a user to manage their vehicle and group grants](/img/screens/access-grants.webp)

## Granting

1. Open Setup, then Access, and pick the person on the left.
2. Grant vehicles, groups, or both.
3. The list on the right shows what they can currently see.

Grants add up: a vehicle is visible when it is granted directly or through
any granted group. Revoking works the same way, one entry at a time, and
takes effect immediately.

## Reviewing

Picking a person shows their current vehicle and group grants in one place.
Review it when someone changes teams: stale grants are the usual reason a
person sees vehicles they no longer need.

## Accounts

Accounts themselves are created by an administrator, not on this page. This
page only decides what an existing basic user may see.

## Source files

- `apps/frontend/src/app/dashboard/admin/access/page.tsx`
- `apps/frontend/src/app/dashboard/admin/access/components/`
- `apps/frontend/src/hooks/useGrants.ts`

## Related

- [Navigating the app](./navigation.md)
- [Users](../admin-console/users.md)
