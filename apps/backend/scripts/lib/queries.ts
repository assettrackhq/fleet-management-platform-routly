/**
 * The filters the operational scripts run, in one place so they can be checked.
 *
 * `cleanup-vehicles.ts` spent months filtering on `flespiDeviceId`, a field
 * renamed to `providerDeviceId` long before. Nothing caught it: `tsc` does not
 * examine a stray key inside a Prisma `where` — the generic inference accepts
 * it — the scripts had no tests, and the failure only appears when someone runs
 * the thing against a production database.
 *
 * Written as plain objects rather than inline at the call sites, they can be
 * held against the generated datamodel in a unit test, which is what
 * `src/__tests__/scriptQueries.test.ts` does. That test fails on a renamed
 * field the way the type checker would if it could see one.
 */

import { WITHOUT_DEVICE, withDeviceWhere } from '../../src/services/devices/identity.js';

/** Vehicles with no tracker behind them: no ident, no provider device id. */
export function vehiclesWithoutDevice(organizationId: string) {
  return { organizationId, ...WITHOUT_DEVICE };
}

/** Vehicles a tracker reports as. */
export function vehiclesWithIdent(organizationId: string) {
  return { organizationId, ...withDeviceWhere({ ident: { not: null } }) };
}

/** Vehicles waiting for an ident to be attached. */
export function vehiclesWithoutIdent(organizationId: string) {
  return { organizationId, OR: [WITHOUT_DEVICE, withDeviceWhere({ ident: null })] };
}
