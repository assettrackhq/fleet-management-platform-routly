---
title: "Groups"
description: "Vehicle groups as a tree: filters, scope for grants and profile overrides."
sidebar_position: 16
---

# Groups

A group collects vehicles into a tree: each group has an optional parent. There is no fixed depth. Setting a parent that would close a loop is refused by `isCircularParent`, which walks up the chain before writing.

## Structure

Parent and child links form the fleet tree. Deleting a group removes the grouping, not the vehicles: member vehicles keep their records and lose the membership. Vehicles can belong to one group; moving one between groups is an update of its `groupId`. The tree endpoint returns the nested structure the fleet filter renders.

## Uses

- Filtering: the group filter narrows every fleet screen to a subtree.
- Access scope: a grant on a group includes its descendants, expanded in `accessControl.ts`.
- Analysis ladder: the `GROUP` rung holds profile overrides between organisation and vehicle, deepest group winning.
- Reports: `RowGroupBy.VEHICLE_GROUP` aggregates one row per group.

## Editing safely

Renaming a group is safe: members reference it by id. Moving a group re-parents its whole subtree, so the analysis overrides and grant scopes that resolve through it change too. Check the effective profiles of affected vehicles after a move. A move that would create a cycle is refused with a validation error naming the parent; nothing is written.

## Limits

Depth is not capped: nest as far as the fleet needs. The only structural rule is no cycles, checked on every parent change. Deleting a group sets member `groupId` to null (`onDelete: SetNull`); vehicles and their history survive.

## Source files

- `apps/backend/prisma/schema.prisma`: model `Group`
- `apps/backend/src/routes/groups/`: CRUD, `tree.ts`, `utils.ts`
- `apps/backend/src/routes/__tests__/groups.cycle.test.ts`: cycle prevention
- `apps/backend/src/lib/rbac/accessControl.ts`: descendant expansion for grants

## Related

- [Analysis profiles and the override ladder](./analysis-profiles.md)
- [Authentication and access control](../architecture/auth-and-rbac.md)
- [Managing vehicles and groups](../user-guide/managing-vehicles-and-groups.md)
