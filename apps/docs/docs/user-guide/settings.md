---
title: "Organisation settings"
description: "Modules, appearance, branding, status threshold, fuel pricing, notifications and analysis thresholds."
sidebar_position: 17
---

# Organisation settings

Settings change the whole organisation. Reading them is open to anyone who
can see the fleet; changing them needs the admin role.

![Organisation settings: theme, brand colour and map style](/img/screens/settings.webp)

## Modules

One switch per product area: alerts, reports, KPI, zones, drivers, fuel,
Eco-Driving and maintenance. Switching a module off removes it from
everyone's navigation. It hides, it does not delete: the data stays and the
module comes back intact.

## Appearance and branding

Set the fleet's display name and logo, and the default theme. The logo must
be a PNG or JPEG image within the size limit shown on the form.

## Status

The offline threshold is the minutes of silence before a vehicle shows as
offline on the map and in the lists. It accepts 1 to 1440 minutes. A low
value flags patchy coverage as offline; a high value keeps briefly silent
vehicles looking live.

## Fuel

Price per litre and currency. Every fuel cost in the app multiplies by this
price, so keep it current.

## Trip detection and scoring

Thresholds for trip detection, driving scores and their weights live here,
beside the organisation-wide alert tuning. Changing a threshold changes
what future analysis produces; already computed history is not rewritten.

## Source files

- `apps/frontend/src/app/dashboard/settings/page.tsx`
- `apps/frontend/src/app/dashboard/settings/components/ModuleSettings.tsx`
- `apps/frontend/src/app/dashboard/settings/components/AppearanceSettings.tsx`
- `apps/frontend/src/app/dashboard/settings/components/BrandingSettings.tsx`
- `apps/frontend/src/app/dashboard/settings/components/StatusSettings.tsx`
- `apps/frontend/src/app/dashboard/settings/components/FuelSettings.tsx`
- `apps/frontend/src/app/dashboard/settings/components/analysis/`

## Related

- [Fuel](./fuel.md)
- [Notifications](./notifications.md)
