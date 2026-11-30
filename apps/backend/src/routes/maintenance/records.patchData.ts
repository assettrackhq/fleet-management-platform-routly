import type { z } from 'zod';
import { HOUR, KM } from './plans.helpers.js';
import { itemRows } from './records.items.js';
import type { recordPatchBody } from './schemas.records.js';

/** The row changes a record PATCH writes: only the fields the body carries. */
export function recordPatchData(
  body: z.infer<typeof recordPatchBody>,
  cost: string | null | undefined,
  organizationId: string,
  userId: string | null
) {
  return {
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.performedAt !== undefined ? { performedAt: body.performedAt } : {}),
    ...(body.status ? { status: body.status } : {}),
    ...(body.odometerKm !== undefined
      ? { odometerMeters: body.odometerKm === null ? null : body.odometerKm * KM }
      : {}),
    ...(body.engineHours !== undefined
      ? { engineSeconds: body.engineHours === null ? null : body.engineHours * HOUR }
      : {}),
    ...(cost !== undefined ? { cost } : {}),
    ...(body.currency !== undefined ? { currency: body.currency } : {}),
    ...(body.vendor !== undefined ? { vendor: body.vendor } : {}),
    ...(body.notes !== undefined ? { notes: body.notes } : {}),
    ...(body.location !== undefined ? { location: body.location } : {}),
    ...(body.planId !== undefined ? { planId: body.planId } : {}),
    updatedById: userId,
    ...(body.items
      ? {
          items: {
            create: itemRows(body.items).map((item) => ({ ...item, organizationId })),
          },
        }
      : {}),
  };
}
