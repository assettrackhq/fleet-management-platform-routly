import { IntervalEngine } from 'fleet-telematics-analytics';
import { expect, it } from 'vitest';
import { routlyContext } from '../../services/calculators/routlyContext.js';
import { app, message, orgId, prisma, vehicleId } from './intervalEngine.fixture.js';

/** What the state manager waits between looks at whether Redis is complete, plus a margin. */
const HYDRATION_CHECK_MS = 2100;

export function cases3() {
  /**
   * Calculator state lived only in Redis, so a flush dropped every open interval
   * without a trace: the closing message found no state, and the interval never
   * got an end. It is also kept in Postgres now and restored on first read.
   */
  it('closes an interval opened before Redis lost its state', async () => {
    await new IntervalEngine(routlyContext(app)).process([
      {
        vehicleId,
        organizationId: orgId,
        messages: [message(0, 0), message(1, 100), message(2, 110), message(3, 120)] as never,
      },
    ]);
    expect(await prisma.calculatorState.count({ where: { deviceKey: vehicleId } })).toBeGreaterThan(
      0
    );

    // A flush, as far as this vehicle is concerned (the fixture's Redis is a
    // mock of its own, but the keys are the real ones).
    await app.redis.del(
      'state-hydrated',
      ...['idle', 'speeding', 'connectivity', 'stop', 'parking', 'geofence-visit'].map(
        (slug) => `state:interval:${slug}:${vehicleId}`
      )
    );
    await new Promise((resolve) => setTimeout(resolve, HYDRATION_CHECK_MS));

    await new IntervalEngine(routlyContext(app)).process([
      {
        vehicleId,
        organizationId: orgId,
        messages: [message(4, 130), message(5, 0), message(20, 0)] as never,
      },
    ]);

    const speeding = await prisma.activity.findMany({ where: { vehicleId, type: 'speeding' } });
    expect(speeding).toHaveLength(1);
    expect(speeding[0].end).not.toBeNull();
    expect((speeding[0].metrics as Record<string, unknown>).maxSpeed).toBe(130);
  });
}
