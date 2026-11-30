/**
 * A device swap mid-range: trip recalculation and the assignment rules.
 */

import { describe, expect, it, vi } from 'vitest';
import { at, deviceSwapFixture, NEW, OLD, run, SWAP, swap } from './deviceSwap.fixtures.js';
import { running } from './tripRecalculation.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.TELEMETRY_BACKEND = 'postgres';
process.env.CLICKHOUSE_MOCK = 'true';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('A device swap mid-range', () => {
  deviceSwapFixture();

  it('recalculates trips from the tracker that was in the van at each time', async () => {
    const { app, organizationId, vehicleId } = swap;
    const { TripRecalculation } = await import('../../services/trip-detection/recalculation.js');
    const getRange = vi.spyOn(app.telemetry, 'getRange');
    try {
      const status = await new TripRecalculation(app).run(
        organizationId,
        running(vehicleId, at(-1, 0), at(0, 0))
      );
      expect(status.error).toBeUndefined();
      const read = getRange.mock.calls.map(([ident, from, to]) => ({ ident, from, to }));
      expect(new Set(read.map((call) => call.ident))).toEqual(new Set([OLD, NEW]));
      expect(read.filter((call) => call.ident === OLD).every((call) => call.to <= SWAP)).toBe(true);
      expect(read.filter((call) => call.ident === NEW).every((call) => call.from >= SWAP)).toBe(
        true
      );
    } finally {
      getRange.mockRestore();
    }
  });

  it('lets the new tracker answer for the van from now on', async () => {
    const { app, vehicleId, oldId, newId } = swap;
    const open = await app.prisma.deviceAssignment.findMany({
      where: { vehicleId, endedAt: null },
      select: { deviceId: true },
    });
    expect(open).toEqual([{ deviceId: newId }]);
    const closed = await app.prisma.deviceAssignment.findFirstOrThrow({
      where: { deviceId: oldId },
    });
    expect(closed.endedAt).toEqual(SWAP);
  });

  it('rejects overlapping assignments in the database', async () => {
    const { app, organizationId, vehicleId, otherVehicleId, newId } = swap;
    const overlap = (deviceId: string, forVehicle: string) =>
      app.prisma.deviceAssignment.create({
        data: { organizationId, deviceId, vehicleId: forVehicle, beganAt: at(-1, 13) },
      });
    // The new tracker is already in the van: it cannot also be in another…
    await expect(overlap(newId, otherVehicleId)).rejects.toThrow(/no_overlap_per_device/);
    // …and the van cannot hold a second tracker over the same time.
    const spare = await app.prisma.device.create({
      data: { ident: `swap-spare-${run}`, organizationId },
      select: { id: true },
    });
    await expect(overlap(spare.id, vehicleId)).rejects.toThrow(/no_overlap_per_vehicle/);
  });
});
