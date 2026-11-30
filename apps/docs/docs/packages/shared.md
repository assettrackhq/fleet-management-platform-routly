---
title: "Package: @routly/shared"
description: "Shared types, Zod schemas, telemetry constants and limits used by the backend and every client."
sidebar_position: 1
---

# Package: @routly/shared

## Purpose

Holds request Zod schemas, response Zod schemas used to build the OpenAPI contract, enums and domain rules. Client response types come from `@routly/sdk` (`components['schemas']`, or `paths` for inline responses), aliased once in the frontend's `@/lib/api/types`.

## What is exported

Two entry points, built with tsup to `dist/`:

| Module | Contents |
|---|---|
| `.` (`src/index.ts`) | Limits, telemetry rules, and everything under `src/types/` |
| `./telemetry` (`src/telemetry.ts`) | Asset classes, statuses and status labels |

`src/types/` holds one module per area: `api`, `drivers`, `errors`, `eventConfig`, `events`, `geofences`, `notifications`, `patch`, `query`, `reports`, `users`, `vehicles`. Highlights:

- `telemetry.ts`: `AssetClasses` (`POWERED`, `UNPOWERED`), `VehicleStatuses` (`moving`, `parked`, `idle`, `offline`), `statusesFor()` per class, and per-class display labels.
- `limits.ts`: `MAX_DATE_RANGE_DAYS` (90), `MAX_LOGO_BYTES`, `LOGO_MIME_TYPES` (PNG and JPEG only; SVG is refused as stored XSS).

## Conventions

Backend code can infer response types locally from the Zod schemas. Clients use the generated SDK response types and adapt their consumers when the contract differs; they do not widen response types with extra fields. Enums stay consistent with `apps/backend/prisma/schema.prisma`.

## Building

The package ships from `dist/`, with a `development` condition pointing at `src/` for workspace use. Rebuild after edits and before relying on them elsewhere:

```bash
pnpm --filter @routly/shared build
```

## Source files

- `packages/shared/package.json`
- `packages/shared/README.md`
- `packages/shared/src/index.ts`
- `packages/shared/src/telemetry.ts`
- `packages/shared/src/limits.ts`
- `packages/shared/src/types/`

## Related

- [Assets and asset classes](../concepts/assets-and-asset-classes.md)
- [API conventions](../api/conventions.md)
