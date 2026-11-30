---
title: "Authentication and access control"
description: "Sign-in methods, sessions, roles, vehicle scope and the guards that enforce them."
sidebar_position: 9
---

# Authentication and access control

## Identity

Better Auth handles identity with email and password. Sign-up stays off: Routly is invite-only (`allowSignUp` defaults false). Users, sessions, accounts and verifications live in the `User`, `Session`, `Account` and `Verification` Prisma models via the Prisma adapter. `BETTER_AUTH_SECRET` signs sessions and the backend refuses to boot in production with it missing, shorter than 32 characters or set to a published placeholder (`apps/backend/scripts/lib/authSecret.ts`). `BETTER_AUTH_URL` is the public base URL. Native mobile sign-in goes through the `routly://` trusted scheme plus bearer tokens.

## Roles

Four roles, weakest first: `USER`, `MANAGER`, `ADMIN`, `SUPER_ADMIN`. Managers see the whole organisation but cannot do admin mutations; admins manage the organisation; SUPER_ADMIN additionally works across organisations through `/v1/admin/*`. Better Auth access control mirrors this: `USER` and `MANAGER` carry user-level statements, `ADMIN` and `SUPER_ADMIN` admin-level ones. See [Roles and permissions](../reference/roles-and-permissions.md).

## Vehicle scope

`MANAGER`, `ADMIN` and `SUPER_ADMIN` see every vehicle in the organisation. A `USER` sees only granted vehicles and groups (`UserVehicleGrant`, `UserGroupGrant`), with group descendants resolved depth-limited to 10 levels. A `USER` with no grants sees nothing. `RBAC_UNGRANTED_USER_ACCESS=organization` restores the old see-everything behaviour as an upgrade escape hatch: set it, hand out grants, remove it.

`resolveVehicleScope` (`lib/rbac/vehicleScope.ts`) returns one of three kinds so callers cannot confuse "no restriction" with "no vehicles": `all` (no filter), `ids` (filter to a non-empty set, intersected with any requested ids), `none` (short-circuit to an empty response without querying, emitting `AND FALSE` in raw SQL).

## The session guard

`plugins/auth.ts` checks each request in order: excluded path, API key, OAuth access token, then session. API keys arrive as `x-api-key` or a bearer token starting with `rk_`; the key acts as its creator at the role it was given, so tenant scoping and grants work unchanged. An OAuth access token (`routly_at_`, issued by the built-in authorization server when `PUBLIC_URL` is set) is looked up by digest and acts as the person who approved it. Both set `request.scopes` and `request.actorType`, and `assertRequestScope` then refuses a request that lacks the scope its method and path need; the role guards run afterwards. See [Connecting AI agents](../api/agents.md). A session sets `request.user`, `userId`, `organizationId` and `role`; banned, inactive or organisation-less users are rejected. Excluded by prefix: `/health`, `/webhook`, `/docs`, `/auth`, `/v1/auth/providers` and the two OAuth discovery documents under `/.well-known/`. (`/metrics`, `/uploads` are excluded in the plugin registration.)

## Single sign-on

One OIDC provider, configured by issuer discovery: `OIDC_ISSUER` (or `OIDC_DISCOVERY_URL`), client id and secret, scopes, optional sign-up with a target organisation and default role (`USER`, `MANAGER` or `ADMIN`). Misconfiguration throws at boot rather than running without SSO. The sign-in page learns the provider from `GET /v1/auth/providers`. See [First admin and single sign-on](../self-hosting/first-admin-and-sso.md).

## Development bypasses

`SKIP_AUTH` and `SKIP_ADMIN_CHECK` are honoured only when `NODE_ENV` is explicitly `development` or `test`. Any other value logs a security error and ignores the bypass. `SKIP_AUTH` additionally accepts `x-test-org-id`, `x-test-user-id` and `x-test-role` headers to impersonate a tenant in tests. `ALLOW_UNAUTHENTICATED_INGEST` is a separate webhook-only opt-out: it accepts telemetry without a credential, is likewise ignored when `NODE_ENV=production`, and leaves the normal credential checks in place otherwise.

## Client side

The web app hides what a role cannot use (`ProtectedRoute`, `RequireRole`, `useRole`), and the admin console gates on SUPER_ADMIN in `AppLayout`. Both are convenience only: every route re-checks the session, the organisation and the role on the backend.

## Source files

- `apps/backend/src/lib/auth.ts`, `apps/backend/src/plugins/betterAuth.ts`, `apps/backend/src/plugins/betterAuth.audit.ts`
- `apps/backend/src/plugins/auth.ts`, `apps/backend/src/lib/authExclusions.ts`, `apps/backend/src/plugins/tenant.ts`
- `apps/backend/src/lib/ssoConfig.ts`, `apps/backend/src/routes/auth/providers.ts`
- `apps/backend/src/lib/rbac/accessControl.ts`, `apps/backend/src/lib/rbac/vehicleScope.ts`
- `apps/backend/src/routes/admin/grants/index.ts`, `packages/auth/src/authClient.ts`
- `apps/frontend/src/components/auth/`, `apps/frontend/src/hooks/useRole.ts`, `.github/SECURITY.md`

## Related

- [Multi-tenancy: organisations and partners](./multi-tenancy.md)
- [API authentication](../api/authentication.md)
- [Roles and permissions](../reference/roles-and-permissions.md)
- [First admin and single sign-on](../self-hosting/first-admin-and-sso.md)
- [API keys](../concepts/api-keys.md)
- [Connecting AI agents](../api/agents.md)
