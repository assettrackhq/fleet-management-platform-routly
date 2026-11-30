---
title: "Package: @routly/config"
description: "Shared TypeScript base configuration."
sidebar_position: 7
---

# Package: @routly/config

## Purpose

One `tsconfig` base for every package in the monorepo. Shared compiler settings live here so strictness cannot drift between packages.

## Usage

Extend the base from the package's own `tsconfig.json`:

```json
{
  "extends": "@routly/config/tsconfig.base.json"
}
```

Every package under `packages/` extends it. The package ships only `tsconfig.base.json` (its sole `exports` entry and only published file) and has no build or test scripts; TypeScript is a peer dependency.

## Options

| Option | Value |
|---|---|
| `target`, `lib` | `ES2022` |
| `module`, `moduleResolution` | `ESNext`, `bundler`, matching the Vite and tsup builds |
| `strict` | `true`, including strict null checks |
| `esModuleInterop` | `true`, for default imports from CommonJS dependencies |
| `skipLibCheck` | `true`, declaration files are not type-checked |
| `forceConsistentCasingInFileNames` | `true`, catches case-only import mismatches |
| `resolveJsonModule` | `true`, allows importing JSON such as `tokens.json` |
| `declaration`, `declarationMap`, `sourceMap` | `true`, emitted types and sourcemaps for workspace consumption |

## Source files

- `packages/config/package.json`
- `packages/config/tsconfig.base.json`

## Related

- [Monorepo and tooling](../development/monorepo-and-tooling.md)
