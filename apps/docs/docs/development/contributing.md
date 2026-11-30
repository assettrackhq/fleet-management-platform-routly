---
title: "Contributing"
description: "How to propose a change: setup, commits, pull requests, coding rules, dependencies and releasing."
sidebar_position: 6
---

# Contributing

This is the one place the rules for changing Routly are written down: setup,
how a change is made, the coding rules, testing, dependencies and releasing.
The legal side (DCO sign-off and the relicensing grant) is in
[`.github/CONTRIBUTING.md`](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/.github/CONTRIBUTING.md#legal),
which is the file GitHub shows when you open a pull request.

Taking part means keeping to the
[Code of Conduct](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/.github/CODE_OF_CONDUCT.md).
Conduct concerns go to conduct@routly.app; security vulnerabilities go to
security@routly.app and are covered by
[SECURITY.md](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/.github/SECURITY.md) instead.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/fleet-management-platform-routly.git`
3. Install dependencies: `pnpm install`
4. Create a feature branch: `git checkout -b feature/your-feature-name`

## Development Setup

### Prerequisites

- Node.js 26 — `nvm use` picks it up from `.nvmrc`
- pnpm 9.15.0 — `corepack enable` picks it up from `packageManager`
- Docker (for running services locally)

One Node and one pnpm, not a floor: `engines` is a bounded range, CI reads the same
`.nvmrc`, and the Docker images build on the same major. `pnpm check:toolchain` fails if
those ever disagree, because a `FROM` line cannot read `.nvmrc` and will otherwise drift
in silence. `engines` is pinned to the major (`>=26 <27`), so moving off it is a
deliberate change to `.nvmrc`, both Dockerfiles and `engines` together.

### Running Locally

```bash
# Start the databases only (PostgreSQL, Redis — ClickHouse is opt-in)
make dev            # or: docker compose -f deploy/docker-compose.dev.yml up -d

# Apply the schema and install the reference event vocabulary
pnpm --filter @routly/backend exec prisma migrate deploy
pnpm --filter @routly/backend db:seed:reference

# Start backend  → http://localhost:3001
cd apps/backend && pnpm dev

# Start frontend → http://localhost:3000 (proxies /api to :3001)
cd apps/frontend && pnpm dev
```

`make -C deploy up` (or `docker compose -f deploy/docker-compose.yml up -d`) instead builds and runs the whole stack in
Docker, which is closer to production but slower to iterate on.

To work without signing in, set `VITE_DISABLE_AUTH=1` (frontend) and
`SKIP_AUTH=true` (backend). Both are hard-gated to non-production.

## Making Changes

Work starts from an issue. Open one — bug report or feature request, the
templates are in `.github/ISSUE_TEMPLATE/` — before you open a branch, so the
problem can be discussed, assigned or declined before anybody writes code
against it. A small, obvious fix may carry its own issue in the same breath;
what it may not do is arrive with no statement of the problem it solves.

1. Keep your changes focused and atomic — one issue per pull request
2. Follow the existing code style and conventions
3. Add tests for new functionality
4. Update documentation as needed
5. Link the issue from the pull request body (`Closes #123`)

### Commit Messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add new feature
fix: resolve a bug
refactor: restructure code
docs: update documentation
style: code style changes
test: add or update tests
chore: maintenance tasks
```

Keep the message about the change. Generated-by lines, assistant session links and
`Co-Authored-By:` trailers for a tool do not belong in a commit message, a PR title
or a PR body — the author is the person who opened it. The one trailer that is
required is `Signed-off-by:`, for the DCO check, and it names you rather than a tool.

### Pull Request Process

1. Update documentation if needed
2. Ensure all tests pass and code lints
3. Request review from maintainers
4. Address feedback promptly

## Project Structure

```
routly/
├── apps/
│   ├── backend/      # Fastify 5 API server (Prisma 7 + ClickHouse + Redis)
│   ├── frontend/     # Vite + React 19 + TanStack Router web application
│   ├── admin/        # Admin console (SUPER_ADMIN), a second Vite + React app
│   └── mobile/       # Expo (React Native) client for iOS and Android
└── packages/         # Shared packages (@routly/shared, @routly/ui, @routly/config, …)
```

## Testing

```bash
# Everything, across the workspace
pnpm test

# One package
pnpm --filter @routly/backend test
pnpm --filter @routly/frontend test
pnpm --filter @routly/admin test

# Backend integration tests (needs the dev databases running)
RUN_INTEGRATION_TESTS=true pnpm --filter @routly/backend test:integration
```

## Coding rules

These hold for every change; reviewers and the checks below enforce them.

- **Files stay under 200 lines.** Biome warns past 300. Split by responsibility
  behind a barrel `index.ts`.
- **Web UI strings live in `i18n/`**, never in components. The admin console
  (`apps/admin/`) is English inline.
- **Web colours are semantic tokens**, such as `bg-background` and
  `text-muted-foreground`. No `bg-white` and no Tailwind palette like
  `text-red-500`; a Biome rule enforces it. Status colours are `text-success`,
  `text-error`, `text-warning` and `text-info`; categories are `text-event-*`.
  Mobile has its own palette (`apps/mobile/docs/DESIGN.md`).
- **Response types come from `@routly/sdk`** (`components['schemas']`, or `paths`
  for inline responses), aliased once in `@/lib/api/types` in the frontend.
  `@routly/shared` holds request Zod schemas, the response Zod schemas that
  build the contract, enums and domain rules.
- **State management on the web.** Server state lives in React Query; UI state
  in `useState`, lifted state or context. No Zustand in `apps/frontend` and
  `apps/admin`. The mobile app does use Zustand, for its settings store; see
  `apps/mobile/docs/ARCHITECTURE.md`.
- **Query keys come from factories** (`lib/queryKeys.ts` or the hook file's own
  `*Keys`), never an array literal at the call site; a lint rule rejects it.
- **Layers point one way** in the frontend: `components/`, `lib/` and `hooks/`
  never import from `app/`, and one dashboard feature never imports another's
  files. What two features share moves to `components/` or `lib/`.
  `pnpm boundaries` checks it.
- **Vite, not Next.** Split heavy screens with `React.lazy` and `Suspense`.
- **TypeScript:** never `any`; use `unknown` and narrow it. Props are
  interfaces; unions are `type`.
- **`ApiError` is an interface** (an RFC 7807 body), so `instanceof` does not
  work. The client throws a plain `Error`; narrow with `error instanceof Error`.
- **Touch targets are at least 44px**, and icon-only buttons carry an
  `aria-label`.
- **Changing an API route?** Run `pnpm contract`; CI gates `openapi.json` and the
  SDK schema.

Before opening a pull request run `pnpm type-check`, `pnpm lint` and `pnpm test`,
and look at the change in both themes and at a phone width.

A change to a form also needs `pnpm --filter @routly/frontend e2e`: it submits the
key forms on a production build of the demo. Only a production build runs the React
Compiler, which is how a form once stopped saving without any test noticing; modules
importing `react-hook-form` are kept out of the compiler by `apps/frontend/scripts/rhfNoMemo.mjs`.
The check is not in the always-on CI gate; the manual `Form e2e` workflow (`gh workflow run e2e.yml`)
runs it on a runner, and a release is not tagged before it is green.

## Tooling and style

- TypeScript strict mode
- `pnpm format:check` and `pnpm type-check` before opening a PR (`pnpm lint` is a fast lint-only alias; the CI gate is `format:check`)
- Follow existing naming conventions
- Keep files under 200 lines (split if needed); `noExcessiveLinesPerFile` warns above 300

Formatting and linting are [Biome](https://biomejs.dev), configured once in
`biome.json` for the whole workspace. The design-system rules that no built-in rule
covers — no raw Tailwind palette, no arbitrary radius, no `rounded-full` lozenge —
are GritQL plugins in `packages/config/biome/`, aimed at `apps/frontend/` and `packages/` only:
`apps/mobile/` keeps a real radius scale of its own. There is no React Compiler analysis
in Biome; hook rules are `useHookAtTopLevel` and `useExhaustiveDependencies`.

```bash
pnpm format        # rewrite files: formatting and import order
pnpm format:check  # what CI runs — the same checks, without writing
pnpm lint          # lint only, for quick local feedback (not the CI gate)
pnpm knip          # dead code and unused dependencies (CI runs it too)
pnpm type-check
```

There is a lightweight pre-commit hook in `.githooks/` (installed by `pnpm install`
via `prepare`, skip once with `git commit --no-verify`). It runs `biome check`
over the staged files only — check, not rewrite — the same check CI runs first.
It does not run types, tests, or secret scans; CI runs the full gates on every
push, plus `pnpm test` and `pnpm build`, and commit messages follow
[Conventional Commits](https://www.conventionalcommits.org) by convention rather
than by enforcement.

That also means nothing scans your staged changes for secrets before they land. `gitleaks`
runs in CI, which catches a leak after it is already in the history — where removing it
means a rewrite. If you would rather catch it earlier, run it yourself:

```bash
gitleaks git --staged --config .gitleaks.toml --redact --no-banner
```

A finding that is not a secret — a synthetic token in a fixture, a placeholder in an
example — is best fixed by making it not look like a credential, which is cheaper than
teaching the scanner about it. Once the value is committed that is no longer an option,
because the scan reads history: record the fingerprint gitleaks prints in
`.gitleaksignore`, with a line saying why it is not a secret.

## Dependencies

The committed `pnpm-lock.yaml` is authoritative. Install with it, never around it:

```bash
pnpm install --frozen-lockfile   # what CI does
```

Dependencies are updated by hand, in a pull request gated by CI like any other change:
nothing opens version-update pull requests, and Dependabot alerts are off, so nothing
opens one when an advisory lands either. That is a deliberate choice and it has a cost:
the audit below is the whole detection mechanism rather than a second opinion on one.

What is not left to a human is noticing a vulnerability. `pnpm audit --audit-level low`
runs in the Security workflow on every push to `main` and weekly on Mondays
(`0 5 * * 1`), and fails on anything at all.
The tree is at zero today, so any advisory that appears is new and turns the build red
the same day it is published.

Neither watches licences, and that is the other way a dependency can cost something.
`pnpm check:licenses` reads the resolved tree and fails on anything that is not
permissive, not file-level copyleft, and not named in the exception list with a reason
beside it. It runs in the same workflow. The repository makes two promises — AGPL-3.0
for the product, Apache-2.0 for the two extracted packages — and both are about the
whole tree rather than the code here, so a GPL package arriving through an ordinary
update breaks the second one silently. One entry is on the exception list today:
`buffers`, reached through `exceljs` → `unzipper@0.10` → `binary`, which carries no
licence field and no licence file at all.

Adding a dependency:

- Check it is not already there. The ladder is: not needed, already in the workspace,
  standard library, platform, an installed dependency, one line of your own.
- Add it to the package that uses it, not the root.
- Prefer a range you would accept automatically (`^`) over a pin, and pin through
  `pnpm.overrides` only to force a fixed version of something transitive.
- Run `pnpm audit` and `pnpm check:licenses` before opening the PR.

### About `pnpm.overrides`

Every entry there exists because a package this project does not depend on directly
shipped an advisory, and the package that does depend on it had not yet moved. They are
not preferences, and they are the kind of thing that outlives its reason: an override on
a version the tree would pick anyway is invisible, and it pins a dependency that could
otherwise be moving forward on its own.

They go stale silently, so check periodically rather than trusting the list. Empty the
block, install, and run `pnpm audit`; whatever comes back is the set still doing work,
and the rest can go. One such pass removed eleven of seventeen entries.

## Releasing

Every package in the workspace carries one version and they go out together, so a
release is one number, one tag and one entry in `CHANGELOG.md`.

1. Move the entries under `## [Unreleased]` into a new `## [x.y.z] — YYYY-MM-DD`
   section, and add the two link definitions at the bottom of the file.
2. Set the version in every `package.json` in one go — the release workflow
   checks each of them against the tag before it builds anything, so a number
   left behind stops the release rather than shipping an image that lies
   about which version it is:

   ```bash
   pnpm version:set x.y.z
   pnpm install --lockfile-only   # the workspace links carry versions
   ```

3. Commit both, and let CI go green. The image job is the one that matters here: it is
   the only thing that builds what a self-hosted deployment actually runs.
4. Tag the commit CI passed on, not the branch tip:

   ```bash
   git tag -a vx.y.z -m "vx.y.z" <sha>
   git push origin vx.y.z
   ```

5. The tag does the rest. `.github/workflows/release.yml` checks the version and
   the changelog, builds the three images for linux/amd64 and linux/arm64, pushes
   them to GHCR with an SBOM and a build-provenance attestation, and opens the
   GitHub release with the changelog section as its notes. Watch it: a failed
   image push leaves a tag with no images behind it, and the fix is to re-run the
   workflow rather than to move the tag.

Below 1.0.0 a minor version may change an interface. Anything a deployment has to act
on — a migration it cannot skip, a renamed environment variable, a changed response —
belongs under **Changed** in the changelog with the action spelled out, because the tag
is the only warning an operator gets.

## Documentation

Behaviour is documented where somebody will look for it: `README.md` for what the
project is and how to run it, `docs/deployment.md` for running it in production, and the
`.env.example` files for what each setting does. If a change alters behaviour, an
endpoint or a default, the same pull request updates whichever of those describes it.

The OpenAPI spec is generated by the backend from its route schemas and served at
`/docs/json`; it is not hand-maintained. `packages/sdk/openapi.json` and
`packages/sdk/src/schema.ts` are that document and the client types generated from
it, both committed and both checked by CI — so a route that changes shape needs
`pnpm contract` in the same pull request. Generating the spec boots the backend in
test mode against nothing, so it needs no database or Redis running.

The pre-commit hook in `.githooks/` runs Biome over the staged files — the same
check CI runs first. `pnpm install` turns it on; `git commit --no-verify` skips it.

Two heavier checks — building the container images and the backup-and-restore
drill — are not part of every run: they live in the **Infrastructure** workflow,
which runs by hand. Run it (`gh workflow run infra.yml`) after touching a
Dockerfile, the compose files, `scripts/backup.sh`, `scripts/restore.sh` or a
migration, and before a release.

## Questions?

- Open an [issue](https://github.com/assettrackhq/fleet-management-platform-routly/issues) for bugs or feature requests
- Ask in [Discussions](https://github.com/assettrackhq/fleet-management-platform-routly/discussions) — questions, ideas, help
- Email: support@routly.app (licensing: sales@routly.app)

We appreciate all contributions, big or small!
