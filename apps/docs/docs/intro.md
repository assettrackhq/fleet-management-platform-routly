---
title: "Routly documentation"
description: "What Routly is, who it is for, and a map of these docs."
sidebar_position: 1
slug: /
---

# Routly documentation

## What Routly is

Routly is an open-source, self-hosted fleet management and GPS vehicle tracking platform: live map, trip detection, fuel analytics, geofencing, driver behaviour scoring and event alerting. It runs on your own servers, with a pluggable telemetry-provider abstraction and self-hosted authentication (Better Auth, email and password, invite-only, with optional OIDC single sign-on).

It is made of a Fastify backend, a React web app, a second React app that is the SUPER_ADMIN console, an Expo mobile app, Postgres, an optional ClickHouse for telemetry at scale, and Redis.

## Who it is for

Fleet admins and managers use the web app to follow vehicles, trips, fuel, geofences and alerts. Operators host the stack with Docker Compose and own its backups and upgrades. Developers change it from the monorepo with `pnpm`, Turbo and Biome. Integrators call the HTTP API described by the committed `packages/sdk/openapi.json`, or use the generated TypeScript client in `packages/sdk`.

Trackers never talk to Routly directly. Telemetry arrives as webhooks from one of three providers: Flespi (hosted gateway, 1,400+ device models), Traccar (a self-hosted gateway covering 200+ tracker protocols), or generic HTTP (any JSON webhook from a tracker or gateway of your own).

## Licences

| Scope | Licence |
|---|---|
| Platform (everything unless noted) | `AGPL-3.0-only` |
| Same code under a paid agreement | Commercial licence in `LICENSE-COMMERCIAL.md` |
| `@routly/sdk`, `fleet-telematics-analytics`, `fleet-telematics-store` | `Apache-2.0` |

Self-hosting the platform for your own fleet triggers nothing under the AGPL. Reselling access to it, white-labelling it, or embedding it in closed-source software needs the commercial licence. This table is not legal advice; read `LICENSE` and `LICENSE-COMMERCIAL.md`.

## Try it first

[demo.routly.app](https://demo.routly.app) runs the whole web app against a seeded fleet of 28 assets in Warsaw, four of them trailers. There is nothing to install and no backend behind it: the demo build answers its own API in the browser. See [Demo mode](./getting-started/demo-mode.md).

## Map of the docs

| Section | Starts with |
|---|---|
| Getting started | [Quickstart](./getting-started/quickstart.md) |
| Architecture | [Architecture overview](./architecture/overview.md) |
| Concepts | [Assets and asset classes](./concepts/assets-and-asset-classes.md) |
| User guide | [Signing in](./user-guide/signing-in.md) |
| Admin console | [Admin console overview](./admin-console/overview.md) |
| Mobile app | [Mobile app overview](./mobile/overview.md) |
| API | [API overview](./api/overview.md) |
| Self-hosting | [Self-hosting overview](./self-hosting/overview.md) |
| Development | [Monorepo and tooling](./development/monorepo-and-tooling.md) |
| Packages | [Package: @routly/shared](./packages/shared.md) |
| Reference | [Environment variables](./reference/environment-variables.md) |

| If you are… | Start at… |
|---|---|
| An end user | [Navigating the app](./user-guide/navigation.md) |
| A fleet admin | [Assets and asset classes](./concepts/assets-and-asset-classes.md), then [Signing in](./user-guide/signing-in.md) |
| An operator | [Self-hosting overview](./self-hosting/overview.md) |
| A developer | [Monorepo and tooling](./development/monorepo-and-tooling.md) and [Architecture overview](./architecture/overview.md) |
| An API consumer | [API overview](./api/overview.md) |

## Versions and support

The current release is `v0.2.0`. Every package in the workspace carries one version and they go out together, so a release is one tag. Before `1.0.0` a minor version may change an interface; anything a running install must act on is called out under **Changed** in the changelog. Read the full history in `CHANGELOG.md` on GitHub, and report vulnerabilities as `.github/SECURITY.md` says, not through the issue tracker.

## Source files

- `README.md`
- `CHANGELOG.md`
- `LICENSE`
- `LICENSE-COMMERCIAL.md`
- `package.json`
- `packages/fleet-telematics-analytics/package.json`

## Related

- [Quickstart](./getting-started/quickstart.md)
- [Demo mode](./getting-started/demo-mode.md)
- [Architecture overview](./architecture/overview.md)
- [Assets and asset classes](./concepts/assets-and-asset-classes.md)
- [Navigating the app](./user-guide/navigation.md)
- [Admin console overview](./admin-console/overview.md)
- [Mobile app overview](./mobile/overview.md)
- [API overview](./api/overview.md)
- [Self-hosting overview](./self-hosting/overview.md)
- [Monorepo and tooling](./development/monorepo-and-tooling.md)
- [Packages](./packages/shared.md)
- [Environment variables](./reference/environment-variables.md)
