import { describe, expect, it } from 'vitest';
import { listQuerySchema as adminEventTypesQuery } from '../../routes/admin/event-types/schemas.js';
import { eventTypesQuerySchema } from '../../routes/events/schemas.js';
import { fuelEventsQuerySchema } from '../../routes/fuel/schemas.js';
import { trackQuerySchema } from '../../routes/vehicles/schemas.js';

/**
 * These four flags were `z.coerce\n.boolean()`, split across lines, so the
 * single-line sweep in #185 missed them and a raw `"false"` read as true
 * (#184). Each schema gets the text as it arrives on the wire.
 */
const range = { from: '2026-10-01T00:00:00.000Z', to: '2026-10-02T00:00:00.000Z' };

describe('query flags read the text "false" as false', () => {
  it('GET /v1/admin/event-types isActive', () => {
    expect(adminEventTypesQuery.parse({ isActive: 'false' }).isActive).toBe(false);
    expect(adminEventTypesQuery.parse({ isActive: 'true' }).isActive).toBe(true);
    expect(adminEventTypesQuery.parse({}).isActive).toBeUndefined();
  });

  it('GET /v1/event-types isActive, defaulting to true', () => {
    expect(eventTypesQuerySchema.parse({ isActive: 'false' }).isActive).toBe(false);
    expect(eventTypesQuerySchema.parse({}).isActive).toBe(true);
  });

  it('GET /v1/fuel/events suddenOnly', () => {
    expect(fuelEventsQuerySchema.parse({ ...range, suddenOnly: 'false' }).suddenOnly).toBe(false);
    expect(fuelEventsQuerySchema.parse({ ...range, suddenOnly: 'true' }).suddenOnly).toBe(true);
    expect(fuelEventsQuerySchema.parse(range).suddenOnly).toBeUndefined();
  });

  it('GET /v1/vehicles/:id/track sampling, defaulting to true', () => {
    expect(trackQuerySchema.parse({ ...range, sampling: 'false' }).sampling).toBe(false);
    expect(trackQuerySchema.parse(range).sampling).toBe(true);
  });

  it('refuses a flag it cannot read rather than calling it true', () => {
    expect(fuelEventsQuerySchema.safeParse({ ...range, suddenOnly: 'maybe' }).success).toBe(false);
  });
});
