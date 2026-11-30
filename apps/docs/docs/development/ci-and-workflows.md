---
title: "CI and workflows"
description: "What each GitHub Actions workflow checks or publishes."
sidebar_position: 11
---

# CI and workflows

Eight workflows live in `.github/workflows/`. All runners are pinned to `ubuntu-24.04` so the image never moves under the build. Reproduce any gate locally with the command in its row.

## Table

| Workflow | Trigger | Jobs | Failing means | Local repro |
|---|---|---|---|---|
| `ci.yml` | PRs and pushes to `main` | Quality plus backend integration | Format, lint, boundaries, dead code, contract, types, tests, build or integration red | The commands below |
| `security.yml` | Push to `main`, PRs, weekly Monday 05:00, manual | Gitleaks secret scan; audit plus licence check | A secret in the range, an advisory at any level, or a non-allow-list licence | `pnpm audit --audit-level low`, `node scripts/check-licenses.mjs` |
| `dco.yml` | Every PR, maintainers included (bot commits are skipped) | Sign-off check | A commit without `Signed-off-by` matching its author | `git log` plus `git rebase --signoff` |
| `release.yml` | Tag `v*.*.*` or manual dispatch | Verify, images, GitHub release | Version/changelog mismatch, or image build and push failed | `pnpm version:set`, tag, re-run |
| `infra.yml` | Manual only | Image builds; backup and restore drill | An image no longer builds or a backup no longer restores | `gh workflow run infra.yml` |
| `e2e.yml` | Manual only; a release gate | Forms save on a production build | A form no longer saves once the React Compiler has run | `pnpm --filter @routly/frontend e2e` |
| `demo.yml` | Push to `main` touching apps/frontend/demo paths, or manual | Type-check, test, build, fingerprint, publish | Demo bundle stale or Cloudflare publish failed | `pnpm --filter @routly/frontend build:demo` |
| `deploy-admin.yml` | Push to `main` touching apps/admin/console paths, or manual | Type-check, test, build, fingerprint, publish | Console bundle stale or deploy over SSH failed | `pnpm --filter @routly/admin build` |

## CI in detail

The quality job runs in this order: toolchain consistency, frozen-lockfile install, workspace dependency builds, Prisma client generation, route-tree generation for frontend and admin, the Expo type reference, `pnpm format:check`, `pnpm boundaries`, `pnpm knip`, the contract check (`pnpm openapi:check`, regenerate the SDK types, fail on a diff), `pnpm type-check`, `pnpm test`, `pnpm build`.

The integration job starts Postgres, Redis and ClickHouse services, installs, builds backend dependencies, generates the client, applies the migrations, checks the schema matches the migrations, then runs `test:integration` with `RUN_INTEGRATION_TESTS=true`.

## Docs site

No workflow builds this site. Serve it with `pnpm docs:dev` and verify links with `pnpm docs:build` (broken links fail the build).

## Dependency updates

Updates are made by hand, in a pull request gated by CI like any other change; nothing opens version-update pull requests. Dependabot did, and its pnpm lockfiles for this workspace failed to install (`ERR_PNPM_BROKEN_LOCKFILE`), while a lone major of an Expo package cannot work outside an SDK upgrade anyway. The Security workflow's audit is what notices a new advisory. Review the `pnpm.overrides` block periodically: empty it, install, run `pnpm audit`, and drop whatever no longer does work.

## Source files

- `.github/workflows/ci.yml`
- `.github/workflows/security.yml`
- `.github/workflows/dco.yml`
- `.github/workflows/release.yml`
- `.github/workflows/infra.yml`
- `.github/workflows/e2e.yml`
- `.github/workflows/demo.yml`
- `.github/workflows/deploy-admin.yml`
- `.github/CODEOWNERS`

## Related

- [Testing](./testing.md)
- [Releasing](./releasing.md)
