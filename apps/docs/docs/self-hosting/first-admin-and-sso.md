---
title: "First admin and single sign-on"
description: "Create the first account, add users, and optionally turn on OIDC."
sidebar_position: 5
---

# First admin and single sign-on

Sign-up is invite-only, so the first account is created from the server.

## First admin

```bash
docker compose -f deploy/docker-compose.prod.yml exec \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a-strong-password' \
  -e ADMIN_ORG_SLUG=your-fleet \
  backend npx tsx scripts/create-admin.ts
```

| Variable | Default | Purpose |
|---|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Required | The login |
| `ADMIN_ORG_SLUG` | `demo-fleet` | Organisation to create or reuse |
| `ADMIN_ORG_NAME` | The slug | Display name for a new organisation |
| `ADMIN_NAME` | `Administrator` | Display name for the user |
| `ADMIN_ROLE` | `SUPER_ADMIN` | Any `UserRole`; `BETTER_AUTH_SECRET` must match the server |

The script creates the organisation if the slug is new, signs the user up through Better Auth, then sets the role and marks the email verified. It is not idempotent: signing up an address that already exists fails. To fix a password, use the reset script instead.

Under `NODE_ENV=production`, which the backend container sets, the script refuses a `BETTER_AUTH_SECRET` the server would refuse at boot: empty, a published placeholder, or shorter than 32 characters. Outside production it only needs the secret to be set.

## Adding users

Further users are created in the app under Setup → Access by an admin of the organisation. There is no public registration page.

## Resetting a password

```bash
docker compose -f deploy/docker-compose.prod.yml exec \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a-new-password' \
  backend npx tsx scripts/reset-password.ts
```

The password must be at least 8 characters. The script hashes it with the same function sign-in verifies against, then verifies it, so success means the login works.

## OIDC

One identity provider, discovered from its issuer. Set the issuer plus client credentials and restart the backend; a sign-in button appears on the login page. Email and password keep working, and either way reaches the same account, matched by email.

```bash
OIDC_ISSUER=https://sso.example.com/realms/fleet
OIDC_CLIENT_ID=routly
OIDC_CLIENT_SECRET=...
OIDC_PROVIDER_ID=sso
OIDC_PROVIDER_NAME=Acme SSO
OIDC_SCOPES="openid profile email"
```

`OIDC_DISCOVERY_URL` overrides the standard `/.well-known/openid-configuration` path for providers that do not publish one there. Register the redirect URI with your provider first; `docs/deployment.md` gives it as `https://your-domain.com/api/auth/callback/<providerId>`, while `apps/backend/.env.example` gives `<BETTER_AUTH_URL>/auth/callback/<OIDC_PROVIDER_ID>`. Use the `docs/deployment.md` form behind the documented proxy setup.

A deployment that sets the issuer without client credentials refuses to boot rather than showing a button that fails at the redirect. An issuer that is not a URL, sign-up without an organisation, or a role outside `USER`, `MANAGER`, `ADMIN` all refuse the same way.

## SSO sign-up

Off by default: SSO signs in people who already have an account. To let the provider create them:

```bash
OIDC_ALLOW_SIGNUP=true
OIDC_DEFAULT_ORGANIZATION_ID=<the organisation's id>
OIDC_DEFAULT_ROLE=USER
```

The organisation id is required because every query is tenant-scoped; a user without one signs in and sees nothing. `SUPER_ADMIN` cannot be granted this way.

## Walkthrough

The tested procedure, including Keycloak, Authentik, Zitadel, Okta, Entra ID and Google notes, is the Single sign-on section of `docs/deployment.md` on GitHub: [docs/deployment.md](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/deployment.md).

## Source files

- `apps/backend/scripts/create-admin.ts`
- `apps/backend/scripts/reset-password.ts`
- `apps/backend/src/lib/ssoConfig.ts`
- `apps/backend/.env.example`
- `docs/deployment.md`

## Related

- [Authentication and access control](../architecture/auth-and-rbac.md)
- [Users](../admin-console/users.md)
