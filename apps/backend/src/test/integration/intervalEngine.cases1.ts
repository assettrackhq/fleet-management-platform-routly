import { IntervalEngine } from 'fleet-telematics-analytics';
import { expect, it } from 'vitest';
import { routlyContext } from '../../services/calculators/routlyContext.js';
import { app, BASE, message, orgId, prisma, vehicleId } from './intervalEngine.fixture.js';
export function cases1() {
  it('carries an interval across two batches and two engine instances', async () => {
    // The speeding interval opens in the first batch and closes in the second. A fresh
    // instance for the second, because on a real deployment that is a different
    // process — everything the runner remembers has to be in Redis.
    await new IntervalEngine(routlyContext(app)).process([
      {
        vehicleId,
        organizationId: orgId,
        messages: [message(0, 0), message(1, 100), message(2, 110), message(3, 120)] as never,
      },
    ]);

    await new IntervalEngine(routlyContext(app)).process([
      {
        vehicleId,
        organizationId: orgId,
        messages: [message(4, 130), message(5, 0), message(20, 0)] as never,
      },
    ]);

    const trips = await prisma.activity.findMany({ where: { vehicleId, type: 'speeding' } });

    expect(trips).toHaveLength(1);
    const metrics = trips[0].metrics as Record<string, unknown>;
    // 130 was in the second batch: reading it back proves the counters survived
    // the boundary rather than restarting.
    expect(metrics.maxSpeed).toBe(130);
    expect(metrics.duration).toBe(
      Math.round((trips[0].end!.getTime() - trips[0].begin.getTime()) / 1000)
    );
  });

  /**
   * An interval with no driver is a trip nobody can be held to and an expense
   * nobody can be billed for. The events path filled this in from the payload;
   * losing it here would have been invisible until somebody opened a driver
   * report and found it empty.
   */
  it('attributes an interval to whoever was assigned when it began', async () => {
    const driver = await prisma.driver.create({
      data: { name: 'Assigned Driver', organizationId: orgId },
    });
    await prisma.driverAssignment.create({
      data: {
        organizationId: orgId,
        vehicleId,
        driverId: driver.id,
        beganAt: new Date(BASE - 3_600_000),
      },
    });

    try {
      await new IntervalEngine(routlyContext(app)).process([
        {
          vehicleId,
          organizationId: orgId,
          messages: [
            message(0, 0),
            message(1, 100),
            message(2, 110),
            message(3, 120),
            message(4, 130),
            message(20, 0),
          ] as never,
        },
      ]);

      const [trip] = await prisma.activity.findMany({ where: { vehicleId, type: 'speeding' } });
      expect(trip.driverId).toBe(driver.id);
    } finally {
      await prisma.driverAssignment.deleteMany({ where: { vehicleId } });
      await prisma.activity.deleteMany({ where: { vehicleId } });
      await prisma.driver.delete({ where: { id: driver.id } });
    }
  });
}
