# Changelog

Notable changes to Routly, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[semantic versioning](https://semver.org/spec/v2.0.0.html) — every package in the
workspace carries the same number, because they are released together and only ever
installed together.

Before 1.0.0 a minor version may change an interface. What that means in practice: a
database migration you cannot skip, a renamed environment variable, or a changed API
response is called out under **Changed** with what to do about it.

## [Unreleased]

### Changed

- The telemetry analytics, ingest adapters and storage now come from one external
  library, [`fleet-telematics-engine`](https://github.com/assettrackhq/fleet-telematics-engine),
  instead of the in-repo `fleet-telematics-analytics` and `fleet-telematics-store`
  packages. Until it is on npm the backend installs the tarball from that repository's GitHub release.

## [0.2.0] — 2026-11-30

The first release from the public repository. The repository was published as a
fresh snapshot, so the history before this release is not part of it, and the issue
and pull-request numbers below refer to that earlier, private history.

### Added

- **Customer onboarding, through the distribution chain.** An integrator holds the
  Flespi token; a sub-dealer sells on it and inherits it; a customer organisation
  belongs to one of them. `Partner` is one table with a self-referencing parent, so
  depth is a commercial decision rather than a migration — the two-table
  integrator-and-dealer shape would have needed one the first time somebody sold
  through a third level. The token is encrypted at rest with AES-256-GCM under a key
  HKDF-derived per partner from `SECRETS_MASTER_KEY`; the partner id is an *input to
  the derivation*, so moving a credential row between partners with an `UPDATE`
  produces a record nobody can open, and changing custody has to be a reseal in code
  where the audit line gets written. Nothing serves a token back: the console shows
  four characters and whether the last check passed.

  The pool is the Flespi registry rather than observed telemetry, which is the point
  — the box an integrator is about to hand over is the one that has never connected,
  and the old unclaimed-device view could not list it. Allocating a device creates
  the vehicle the customer works with, and stamps `allocatedAt` on it: telemetry is
  keyed by `ident` alone, so a tracker that changes hands carries its history with
  it, and `/v1/vehicles/:id/track` now floors its window at that moment. Deallocating
  is deliberately not the reverse — the customer keeps the vehicle and everything
  hanging off it, deactivated, while the identifiers it held go back to the pool for
  whoever gets the box next.

  Inside a customer, `/v1/admin/organizations/:id/vehicles` and
  `/v1/admin/vehicles/:id` create and edit units across organisations, reusing the
  product's own validation; accounts are the existing `/v1/admin/users`, with the
  organisation fixed. Every mutation is audited.

- **The admin console, in this repository.** `apps/admin/` is the SUPER_ADMIN console on
  admin.routly.app — tenants, accounts, ingest health, retention, sensor mappings,
  calculators and the audit trail — moved out of the archived repository it was
  stranded in. What was live had been built on 8 September 2026 and was reading API
  errors out of fields the backend does not send, so every refusal reached the
  operator as "Request failed with status 409" instead of the sentence the server
  wrote. It is the same design system as the product now rather than a copy of it
  taken two weeks before the product grew a control-height ladder and an elevation
  scale: `@routly/tokens` and `@routly/ui` carry the stylesheets both apps import, so
  the console cannot drift from the app it administers again.
  `.github/workflows/deploy-admin.yml` rebuilds it on a push to main, which is what
  nothing did before; `deploy/ship-admin.sh` is the same sequence by hand.

- **Service reminders.** A maintenance plan per vehicle on an interval of distance,
  engine hours or calendar time, with a lead window, and a screen sorted by what is
  latest rather than by what was entered first. An hourly job turns a plan that has
  come due into the same event and alert machinery everything else uses, and marks it
  so it says so once rather than every hour. Completing a service writes a record —
  odometer, hours, cost, vendor — and rolls the plan forward in the same transaction.
  A new plan starts from the vehicle's current odometer and engine hours, so a plan
  written for a truck already at 90,000 km is not born 80,000 overdue; one written
  before the vehicle ever reported waits for its first reading and starts there. Each
  plan is its own alert — two services overdue on one van are two incidents — and the
  next interval's overdue is a new one rather than a repeat suppressed for ever.
- **Commands to the tracker.** Engine stop and resume, digital outputs, a position
  request, a reboot, and a raw protocol command, over Traccar or a generic gateway;
  Flespi declares only the raw one, because its command set is per-protocol and
  approximating an engine cut onto a relay would be a lie told to a moving vehicle.
  Immobilising is refused above 5 km/h and on a reading older than five minutes, in
  the service rather than the route, so nothing can reach the gateway around it.
  Every attempt is audited, and every command is a row before it is a request.
- **API keys.** A long-lived credential for a system that is not a person: created at
  or below the issuer's own role, scoped to their organization, shown once, revocable,
  and accepted by the same middleware as a session — so every tenant guard and every
  grant applies to it unchanged.
- **Single sign-on (OIDC).** Set `OIDC_ISSUER`, `OIDC_CLIENT_ID` and
  `OIDC_CLIENT_SECRET` and the sign-in page grows a button; leave them unset and
  nothing changes. Sign-up stays closed unless you open it, and `OIDC_DEFAULT_ROLE`
  will not accept `SUPER_ADMIN`.
- **Released images, and a workflow that publishes them.** `docker-compose.prod.yml`
  has always pulled `ghcr.io/<owner>/<repo>-{backend,frontend,nginx}`, and nothing
  ever put them there — the deployment guide told operators to push from their own
  CI, which is a strange thing to ask of someone who wanted to run the product. A
  tag now builds all three for linux/amd64 and linux/arm64, with an SBOM and a build
  provenance attestation, and writes the release notes from this file. The tag is
  checked against every package.json first, so a build cannot claim a version the
  repository does not.
- **The API contract, published.** `packages/sdk/openapi.json` is the
  document the backend generates from its own route schemas, committed — so you can
  read the API, diff two versions or generate a client for any language without
  running anything. `packages/sdk` is the TypeScript client generated from it,
  Apache-2.0 rather than AGPL because a client library has to be safe to link into
  whatever you already run. CI regenerates both and fails on a difference.
- **A backup pipeline.** `scripts/backup.sh` writes one checksummed archive — the
  Postgres dump, the raw telemetry on request, and a manifest — prunes by retention,
  and can encrypt it and copy it offsite. `scripts/restore.sh` puts it back, verifying
  the checksum before it touches the database and making you type the database name
  first. The Infrastructure workflow (`.github/workflows/infra.yml`, run by hand)
  restores from a real archive, both halves of it, which is the only way to know a
  backup script still works. `scripts/systemd/` runs it nightly.
- **A mobile client.** An Expo (React Native) app for iOS and Android, in `apps/mobile/`,
  against the same API and the same `@routly/shared` contract as the web app — same
  accounts, same invite-only sign-in. Seventeen screens: the live map, trips, fuel and
  driving insights, saved reports, alerts and settings. Configuration, screens and the
  design rules are under [apps/mobile/docs](./apps/mobile/docs). Nothing in the backend or the web
  app changed to accommodate it.
- A licence gate over the whole dependency tree, `pnpm check:licenses`, run on every
  push and nightly. It reads the resolved tree, evaluates the SPDX expression and
  fails on anything that is not permissive, not file-level copyleft, and not recorded
  as an exception with a reason. The tree had only ever been surveyed by hand.

### Changed

- **Service plans: run `ops:backfill-maintenance-origin` once, before the new backend's
  first reminder tick.** Plans written before origins existed counted distance and
  engine hours from zero, and a never-serviced calendar plan counted from "now" and
  never came due; the calendar now counts from creation, and email reminders are on
  for anyone who never set a preference. Left alone, the first tick after the upgrade
  tells every user about every plan that is suddenly overdue, by email. The script
  snapshots the current readings as origins and marks plans that are already due as
  told, without sending anything. It runs from the new image before it starts:

  ```bash
  docker compose -f deploy/docker-compose.prod.yml run --rm backend \
    npx tsx scripts/maintenance-backfill-origin.ts --all-orgs           # dry run: what changes
  docker compose -f deploy/docker-compose.prod.yml run --rm backend \
    npx tsx scripts/maintenance-backfill-origin.ts --all-orgs --apply
  ```

  The dry run reports how many plans change standing against the old semantics,
  calendar flips included — the number to warn a customer about.

- **Maintenance attachments need the `backend_storage` volume.** Receipts and work
  orders on service records are written to `/app/storage` (`STORAGE_DIR`), private
  and outside `/uploads`. Both compose files now mount a `backend_storage` volume
  there; a deployment with its own compose file must add one, or every attachment
  disappears with the container.

### Fixed

- Telemetry did not reach ClickHouse 24.8, the version every compose file runs.
  The insert asked for deduplication in the dependent views (so a redelivered batch
  is not counted twice in the hourly rollup), and the client sends every insert as
  an async insert. 24.8 refuses that combination outright: "Deduplication in
  dependent materialized view cannot work together with async inserts". Telemetry
  inserts are synchronous now. They come in batches already, and the duplicate is
  still dropped from `telemetry` and `telemetry_hourly` alike. CI also applies the
  ClickHouse schema before the integration suite. It never did, so the suites that
  read ClickHouse for real had never passed there.

- A rate-limited request answered `500 An unexpected error occurred`.
  `@fastify/rate-limit` builds its own RFC 7807 document and throws the plain
  object, which carries `status` and no `statusCode`; the error handler's fallback
  reads `statusCode`, so every throttled request was reported as an internal fault
  and logged as one, and the `retryAfter` the limiter had computed never left the
  server. Any thrown value that is already a problem document now keeps its own
  status.
- The console declared `Content-Type: application/json` on requests with no body,
  which Fastify refuses outright — "Body cannot be empty when content-type is set to
  'application/json'". Every bodyless `POST` the console makes, such as syncing a
  partner's pool or testing its token, was a 400 before it reached a route.
- The retention screen answered 500 for everybody. `RETENTION_RULES` and the
  lookup table that mapped a rule to its Prisma delegate were two lists, and when
  `MaintenanceRecord` and `DeviceCommand` were given rules nobody added them to
  the map, so `getUsage` called `count` on `undefined`. The delegate is a field on
  the rule now — a rule without one does not compile — and a test pins that it is
  the model the rule names.
- The console and the product looked like two applications in the places a shared
  button could not reach: a 24px bold page title against the product's 17px
  semibold, `p-6` and `space-y-6` against the product's 16px rhythm, a taller rail
  row with a smaller corner and no accent marker, and a bar above every page that
  the product does not have. The page frame, the title block, the rail's row and
  the failure and loading states now come from `@routly/ui` too, and the console's
  appearance and account controls moved into the foot of the rail.

### Security

- `decode-uri-component` is installed as an alias for `safe-decode-uri-component@1.2.1`
  through `pnpm.overrides`, closing a quadratic-time percent-decoding advisory
  ([GHSA-vcc3-ghjq-m6fr](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr)) that the
  upstream fix could not close here — 0.5.0 is ESM-only and `query-string@7`, which
  reaches it through `expo-router`, is CommonJS. [SECURITY.md](./.github/SECURITY.md) records
  what was compared before the substitution.
- Every advisory `pnpm audit --audit-level low` reported is closed: `fastify`,
  `nodemailer`, `vite` and `zod` were upgraded, and vulnerable transitive packages
  (`body-parser`, `effect`, `fast-uri`, `follow-redirects`, `glob`, `ip-address`,
  `joi`, `minimatch`, `node-forge`, `qs`, `serialize-javascript`, `seroval`,
  `undici`, zod 4) are pinned to their first fixed release with `pnpm.overrides`.
  Two advisories with no usable fix — `braces`, and the zod 3 that `@expo/cli` 57
  still needs — are ignored by ID, and [SECURITY.md](./.github/SECURITY.md) says why.

## [0.1.0] — 2026-09-22

First tagged release. Self-hosted fleet management, running against live fleets before
it was tagged, which is what the version number is about: the product works, the
interfaces are not promised yet.

### Added

- **Telemetry ingestion** through three provider paths — Flespi, a self-hosted Traccar
  gateway, and a generic JSON webhook — behind one normalizer, so a tracker is a
  configuration rather than a code change.
- **Two telemetry stores**, chosen with `TELEMETRY_BACKEND`: PostgreSQL for a small
  fleet with one datastore to run, ClickHouse for high-volume ingest and long retention.
  Both implement the same interface, and the ClickHouse schema has migrations.
- **Live map and fleet view** on MapLibre — no map API key, no per-vehicle fee.
- **Calculators**: trip detection, idle time, speeding, harsh braking and acceleration,
  fuel level and drain events, geofence entry and exit, and driver scoring. They run
  over batches with state carried between them, the way ingestion delivers messages.
- **Reports** over objects and events, exported as CSV, Excel or PDF, with the
  operator's own branding on the PDF.
- **Alert rules and notifications**, with an outbound webhook subscription for anything
  the product does not send itself.
- **Multi-tenancy and RBAC**: organisations, groups, per-user vehicle and group grants,
  and an invite-only Better Auth setup with email and password. No SaaS account.
- **A demo build** that answers its own API in the browser, published at
  [demo.routly.app](https://demo.routly.app) — a seeded fleet of 24 vehicles, nothing to
  install and nothing reaching a server.
- **Deployment**: Docker Compose for development and production, nginx in front,
  Prometheus metrics behind a bearer token, Grafana dashboards, Loki and Promtail for
  logs, and Alertmanager.
- **Two extracted packages**, `fleet-telematics-analytics` and
  `fleet-telematics-store`, Apache-2.0 so they can be used in closed products. Neither
  is published yet.

### Security

- Secret scanning (gitleaks) over the full history and `pnpm audit --audit-level low`
  run on every push and nightly; the tree is at zero advisories.
- The metrics endpoint requires `METRICS_TOKEN` and is refused at the proxy.
- Provider webhooks authenticate with a shared secret compared in constant time.

[Unreleased]: https://github.com/assettrackhq/fleet-management-platform-routly/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/assettrackhq/fleet-management-platform-routly/releases/tag/v0.2.0
