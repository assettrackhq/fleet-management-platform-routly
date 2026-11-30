---
title: "Drivers"
description: "Manage driver records, keys and assignments."
sidebar_position: 13
---

# Drivers

Drivers links people to the vehicles they drive. A trip with a known driver
can be scored, filtered and reported per person. This page needs the admin
role and the drivers module switched on.

![The drivers roster: contact, licence, assigned vehicles and status](/img/screens/drivers.webp)

## Driver list

The list supports search and paging. Each row shows the name, contact
details and whether the driver is active. The edit button opens the same
form as adding; deleting asks for confirmation first.

## Creating a driver

1. Choose the add button.
2. Enter the full name. It is the only required field.
3. Optionally add the phone, email, key identifier and dates.
4. Save.

The key identifier ties the record to the key or card the driver uses in
the vehicle, so trips can be matched to the right person.

## Assigning to vehicles

Assign a driver to a vehicle on the vehicle's assignments tab, which also
keeps the history of past assignments. The driver picker elsewhere in the
app, for example in filters, searches the same records.

Deactivating a driver keeps the record and its history but stops offering
them in pickers.

## Source files

- `apps/frontend/src/app/dashboard/drivers/page.tsx`
- `apps/frontend/src/app/dashboard/drivers/components/`
- `apps/frontend/src/app/dashboard/components/DriverSelect.tsx`
- `apps/frontend/src/hooks/useDrivers.ts`

## Related

- [Managing vehicles and groups](./managing-vehicles-and-groups.md)
- [Eco-Driving](./eco-driving.md)
