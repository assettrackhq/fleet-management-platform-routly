# @routly/shared

Cross-app **single source of truth** for Routly's domain types and validation schemas.

Every domain type is defined as a [Zod](https://zod.dev) schema with a `z.infer`-derived
TypeScript type, so runtime validation and compile-time types stay in sync. UI helper maps
(labels, colors) live alongside the schemas.

## Usage

```ts
import {
  VehicleStatusSchema,
  VehiclesQueryParamsSchema,
  type Vehicle,
} from '@routly/shared';

const params = VehiclesQueryParamsSchema.parse({ page: '2', limit: '50' }); // coerced to numbers
```

Add it as a workspace dependency:

```jsonc
// package.json
"dependencies": { "@routly/shared": "workspace:*" }
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm --filter @routly/shared build` | Bundle to `dist/` (ESM + types) via tsup |
| `pnpm --filter @routly/shared type-check` | `tsc --noEmit` |
| `pnpm --filter @routly/shared test` | Vitest |
| `pnpm lint` (repository root) | Biome, over the whole workspace at once |

## Conventions

- Keep enums consistent with `apps/backend/prisma/schema.prisma` (e.g. `TriggerType`, `Severity`).
- When a consumer needs extra fields, **extend** the shared type rather than redefining it.
- Consumed by `@routly/backend`, `@routly/frontend` and `@routly/mobile` — every app in
  the workspace.

> **Known divergence:** `VehicleStatus` is `moving | parked | idle | offline` here (the API
> contract value), while the web UI displays `stopped` and maps it to `parked` at the query
> boundary (`apps/frontend/src/lib/transformers/mappers.ts`). Unifying this vocabulary is a pending product
> decision — do not change it without updating every consumer and the API mapping together.
>
> Only the *name* differs. `VehicleStatusColors` here is the single map both apps render:
> `apps/frontend/src/lib/vehicleStatusColors.ts` derives from it rather than keeping a copy. Red
> means "we have lost contact with this tracker"; a parked vehicle is grey.
