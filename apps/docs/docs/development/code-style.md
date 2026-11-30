---
title: "Code style"
description: "File-size limit, naming, imports, TypeScript rules and conventions per layer."
sidebar_position: 7
---

# Code style

This page condenses the rules in the [contributor guide](./contributing.md), which is authoritative. `biome.json` enforces the machine-checkable subset; the rest is review.

## File size

Target 200 lines per file and split before a file grows large. Biome warns above 300 lines, counting comments but not blanks. Split by responsibility (sub-component, hooks, types, utils) with a barrel `index.ts`, not by line count. Exempt: tests, `test/` and `seed/` directories, locale tables and `routeTree.gen.ts`.

## Naming

Components are `PascalCase` (`VehicleCard`), functions `camelCase` (`formatDate`), hooks `camelCase` with `use` (`useVehicles`), constants `UPPER_SNAKE_CASE`, interfaces `PascalCase` with `Props` or a type name (`ButtonProps`). Booleans read as assertions: `isLoading`, `hasError`, `canDelete`. Handlers are `handleClick` at the definition and `onSubmit` at the prop. Component files are `PascalCase`, utils and hooks `camelCase`.

## Imports

Order is fixed and Biome enforces it: React and router first, then external libraries, then `@/` absolute imports, then relative imports. `pnpm format` rewrites import order automatically.

## TypeScript

Strict mode throughout, on the shared base config. Interfaces describe props; `type` describes unions and intersections. Never `any`: use `unknown` and narrow it. Prefer optional chaining and `??` over manual guards.

## State and errors

The web app has no global store. Component state stays in `useState`, shared UI state is lifted to the nearest parent or a provider, and all server data goes through React Query.

The API client turns failed responses into plain `Error` objects, so narrow with `instanceof Error`. `ApiError` is an interface for the RFC 7807 body, not a class, and `instanceof` against it does not compile.

## Performance

Split heavy screens such as maps and charts with `React.lazy` and a `Suspense` fallback. Memoise expensive computations, keep references stable, avoid inline objects and arrays in JSX props, and virtualise lists beyond about 100 rows.

## Comments

Comments explain why the code looks the way it does, not what it does. A deliberate simplification records its ceiling and upgrade path so the next reader knows where it ends.

## Source files

- `apps/docs/docs/development/contributing.md`
- `.github/CONTRIBUTING.md`
- `biome.json`
- `packages/config/tsconfig.base.json`

## Related

- [Design system](./design-system.md)
- [Contributing](./contributing.md)
- [Monorepo and tooling](./monorepo-and-tooling.md)
