---
title: "Modules, settings and branding"
description: "Organisation-level switches: which modules are on, status and fuel defaults, branding."
sidebar_position: 22
---

# Modules, settings and branding

Organisation settings are rows of `org_setting (organization_id, key, value)`; the key is the setting's name and the organisation is a column. A deployment-wide setting is a row of `system_setting (key, value)`. The API namespace lives under `/v1/admin/settings/*`.

## Modules

`TOGGLEABLE_MODULES` lists eight switches: `alerts`, `reports`, `kpi`, `geofences`, `drivers`, `fuel`, `ecoDriving`, `maintenance`. Absent means on, so a module added later appears without every organisation opting in. Switching off hides the navigation and screens; stored data stays. The web rail reads toggles through `useModules`, cached for five minutes.

## Defaults and overrides

Resolution order for defaults: organisation setting, then environment default, then built-in default. This applies to the offline threshold (`status:offlineThresholdMinutes`, env `OFFLINE_THRESHOLD_MINUTES`, built-in 10 minutes clamped to 1–1440) and fuel pricing (`fuel:pricing`, env `FUEL_PRICE_PER_LITER` and `FUEL_CURRENCY`, built-ins `0` and `USD`).

## Branding

Branding sets the organisation name and logo through the branding API. Logos accept PNG and JPEG only (`LOGO_MIME_TYPES`), up to 500 KiB (`MAX_LOGO_BYTES`). SVG is refused: it can carry scripts and external references, which a stored logo must never do.

## Where settings live

`services/settingsStore.ts` reads and writes both tables (`readSetting`, `writeSetting`); each setting is a JSON value under a name such as `fuel:pricing`. Reads cache under `settings:{organization or system}:{key}` and refresh on write.

## Failure behaviour

An invalid value is rejected with a validation error and the previous setting stays. A missing row is not an error: resolution falls through to the env default and then the built-in, so a fresh organisation behaves like the defaults until an admin changes something.

## Source files

- `apps/backend/src/services/settings.ts`: `TOGGLEABLE_MODULES`, offline threshold, fuel pricing, `settingsStore.ts` for the `org_setting` and `system_setting` tables
- `apps/backend/src/routes/admin/settings/index.ts`: `/v1/admin/settings/*`
- `apps/backend/prisma/schema.prisma`: models `OrgSetting`, `SystemSetting`
- `apps/backend/src/services/branding.ts`: branding storage
- `apps/backend/src/services/logoUpload.ts`: logo validation
- `packages/shared/src/limits.ts`: `MAX_LOGO_BYTES`, `LOGO_MIME_TYPES`

## Related

- [Organisation settings](../user-guide/settings.md)
- [Analysis profiles and the override ladder](./analysis-profiles.md)
