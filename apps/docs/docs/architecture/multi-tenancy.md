---
title: "Multi-tenancy: organisations and partners"
description: "How data is isolated per organisation and how partners (integrators) sit above organisations."
sidebar_position: 10
---

# Multi-tenancy: organisations and partners

## The tenant boundary

Every tenant row carries `organizationId`. Every `/v1` request gets it from the session: the auth guard rejects signed-in users without an organisation, and `requireOrganizationId` throws 401 instead of letting an `undefined` value silently drop out of a Prisma `where` (which would match every tenant). A SUPER_ADMIN works across organisations only through `/v1/admin/*` routes. `plugins/__tests__/orgScoping.test.ts` pins the isolation guarantee; `test/integration/partnerContracts.test.ts` covers partner flows end to end.

## Organisations

An organisation owns users, vehicles, drivers, groups, rules, settings and branding, and is managed through `routes/admin/organizations/index.ts`. Per-organisation settings live in `org_setting (organization_id, key)`, and deployment-wide ones in `system_setting (key)`. A self-hosted install with one company is one organisation; partners can be ignored.

## Partners

A partner is an integrator or dealer above organisations. The tree builds through `parentId` (`Restrict` on delete, so a parent with children cannot be removed), with `isActive`, an encrypted telematics-platform credential (`PartnerCredential`), channels (`PartnerChannel`) and a device pool (`PartnerDevice`). Managed in `routes/admin/partners/` and the console's partner screens.

## Device pool and allocation

`inventory.ts` lists the partner's devices, `allocation.ts` assigns a device to an organisation (which is how it becomes an organisation vehicle), and `sync.ts` reconciles the pool with the gateway. The pool is `device` rows with a `partner_id`; allocation gives the row an `organization_id` and opens a `device_assignment` that begins at the handover, so a reader of the customer's vehicle never sees what the box sent an earlier owner. Deallocation ends the assignment and clears `organization_id`. A device whose organisation is deleted goes with it, and the next sync refills the pool. Per-partner Flespi access is resolved in `services/telemetry-providers/flespi/registry.ts`.

## Secrets at rest

Partner tokens must come back out in plaintext, so they are encrypted, not hashed: AES-256-GCM in `lib/crypto/secretBox.ts`, with a per-record data key derived by HKDF-SHA256 from `SECRETS_MASTER_KEY` (32+ bytes, hex or base64). Without the key, storing a credential answers 503 and nothing else is affected. After losing the key, the console names the partner that needs a new token; old ciphertext cannot be recovered.

## Single-tenant installs

One company means one organisation and no partners. Tenant scoping still applies to every query; it just always resolves to the same organisation.

## Source files

- `apps/backend/prisma/schema.prisma` (`Organization`, `Partner`, `PartnerCredential`, `PartnerChannel`; the pool is `Device` rows with a `partnerId`)
- `apps/backend/src/plugins/tenant.ts`, `apps/backend/src/routes/admin/organizations/index.ts`
- `apps/backend/src/routes/admin/partners/`, `apps/backend/src/lib/crypto/secretBox.ts`
- [`fleet-telematics-engine/src/ingest/providers/flespi/registry.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/ingest/providers/flespi/registry.ts)
- `apps/backend/src/plugins/__tests__/orgScoping.test.ts`, `apps/backend/src/test/integration/partnerContracts.test.ts`
- `apps/admin/src/components/partners/`, `apps/admin/src/components/organizations/`

## Related

- [Authentication and access control](./auth-and-rbac.md)
- [Partners and credentials](../admin-console/partners.md)
- [Organizations](../admin-console/organizations.md)
