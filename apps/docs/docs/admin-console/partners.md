---
title: "Partners and credentials"
description: "Partner tree, encrypted credentials, channels and the device pool."
sidebar_position: 3
---

# Partners and credentials

Partners are the distribution chain. An integrator holds the telematics-platform token and the device pool. A sub-dealer sells on the integrator's account and inherits its token. The list is flat with a `parentId` per row and the console renders the tree, showing token state, pool size and customer count per row.

## Partner tree

`New integrator` creates a top-level partner. Each row can add a child, creating a sub-dealer under it. Deleting is restricted: a partner with sub-dealers or organisations is rejected, so the chain cannot be cut out from under customers.

## Credentials

The `Flespi token` card stores the partner's token. It is tested against the gateway before it is stored, so a token that does not work is never kept. At rest it is encrypted under `SECRETS_MASTER_KEY`. No endpoint returns the token. The console shows only the hint, a `Stored` or `Failing` badge, when it was last checked and the last error.

A sub-dealer with no token of its own uses the one above it in the chain. Store one on the sub-dealer only to override the inherited token. The card also offers `Test`, `Sync channels and devices` and `Remove`. Sync is disabled on a partner that inherits its pool, with a pointer to the holder.

## Channels

Channels are what the token can reach, synced rather than authored here. The table shows name, provider channel id, protocol, device count, `Connected` or `Gone`, and sync time. A channel the token can no longer see is kept and marked `Gone`, because devices still point at it.

## Device pool

The pool lists devices from the provider registry, not from observed telemetry, so a registered box that never connected is still listed and can be handed to a customer. Filter by `All`, `Free` or `Allocated`, and search by name, ident or device id. A partner that inherits its token shows a pointer to the holder's pool instead; allocating from that pool can still land in this partner's customers.

Allocating picks a customer organisation belonging to this partner or below it, and creates the vehicle. Telemetry is keyed by `ident` alone, so the allocation stamps a start date on the vehicle: the new customer never sees where the box went for the previous one. Deallocating returns the device to the pool and deactivates the vehicle. The vehicle row, its trips, events and expenses stay with the customer.

## Failure messages

- `SECRETS_MASTER_KEY is not configured, so tokens cannot be stored`: the backend answers `503` on `PUT /v1/admin/partners/:id/credential`. Nothing else is affected.
- `Flespi refused the token`: the gateway rejected it at store or test time. The error text is shown on the card.
- `This device has no identifier yet`: allocation is rejected, because telemetry could not be matched to it.
- `This device is already allocated`: the device has a vehicle. Deallocate it first.

## Source files

- `apps/admin/src/components/partners/PartnersPage.tsx`
- `apps/admin/src/components/partners/PartnerDetailPage.tsx`
- `apps/admin/src/components/partners/CredentialCard.tsx`
- `apps/admin/src/components/partners/ChannelsCard.tsx`
- `apps/admin/src/components/partners/PoolTable.tsx`
- `apps/admin/src/components/partners/AllocateDialog.tsx`
- `apps/backend/src/routes/admin/partners/tree.ts`
- `apps/backend/src/routes/admin/partners/credentials.ts`
- `apps/backend/src/routes/admin/partners/inventory.ts`
- `apps/backend/src/routes/admin/partners/allocation.ts`
- `apps/backend/src/services/partners/sync.ts`
- `apps/backend/src/lib/crypto/secretBox.ts`

## Related

- [Organizations](./organizations.md)
- [Multi-tenancy: organisations and partners](../architecture/multi-tenancy.md)
