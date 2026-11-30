---
title: "Organizations"
description: "Create organisations, manage their units and see their detail."
sidebar_position: 2
---

# Organizations

The list shows every organisation with its partner (or `Direct`), an active badge, user, vehicle and geofence counts, and its age. Search matches name and slug. Opening a row shows the detail page.

## Creating an organisation

`New Organization` asks for three fields:

- `name`, for example `Acme Corp`.
- `slug`, generated from the name and editable. Only lowercase letters, numbers and hyphens (`^[a-z0-9-]+$`), up to 100 characters. It must be unique. A duplicate is rejected with a conflict error.
- `partner`, or `Direct — no partner`. The partner decides which device pool the organisation can draw from: a device can only be allocated out of the pool of the partner the organisation belongs to.

## Detail page

The detail page has two tabs. `Units` lists the organisation's vehicles. `Users` lists its accounts with name, email, role and status, and an invite button scoped to this organisation.

## Units

`New unit` opens `UnitDialog` with text fields (`name`, `plateNumber`, `brand`, `model`, `color`, `vin`), number fields (`year`, `fuelTankVolume`, `initialMileage`, `speedLimit`), the tracker identifier (`ident`, the IMEI), the asset class (`POWERED` or unpowered), and group and driver pickers. The table shows unit, ident, class, source and status. Source is either `Allocated from a pool` or `Created here`.

A unit that came out of a partner pool has its identifier managed by the allocation. The field is shown but disabled. A unit with no identifier records nothing until one is set or a device is allocated.

## Deleting or deactivating

There is no delete endpoint. Organisations are deactivated with `PATCH /v1/admin/organizations/:id` setting `isActive` to false, which flips the badge to `Inactive`. Data is kept.

## Source files

- `apps/admin/src/components/organizations/OrganizationsPage.tsx`
- `apps/admin/src/components/organizations/CreateOrganizationDialog.tsx`
- `apps/admin/src/components/organizations/OrganizationDetailPage.tsx`
- `apps/admin/src/components/organizations/UnitsTable.tsx`
- `apps/admin/src/components/organizations/UnitDialog.tsx`
- `apps/admin/src/components/organizations/unitFields.ts`
- `apps/backend/src/routes/admin/organizations/index.ts`
- `apps/backend/src/routes/admin/vehicles.ts`

## Related

- [Partners and credentials](./partners.md)
- [Multi-tenancy: organisations and partners](../architecture/multi-tenancy.md)
