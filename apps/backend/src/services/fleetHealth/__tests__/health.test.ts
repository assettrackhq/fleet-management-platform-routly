import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { getFleetHealth } from '../health.js';

/**
 * ClickHouse answers `max(timestamp)` without a zone today, but a server whose
 * output format zones it would have turned a glued-on `Z` into `…ZZ`, an
 * Invalid Date that throws in `toISOString()` and fails the whole page.
 */

function build(lastSeen: string) {
  return {
    telemetry: {
      getDeviceActivity: async () => [{ ident: 'dev-1', messages: 3, lastSeen, maxSpeed: 40 }],
    },
    prisma: {
      device: { findMany: async () => [{ ident: 'dev-1' }] },
      vehicle: {
        findMany: async () => [
          {
            id: 'veh_1',
            name: 'Van 1',
            deviceAssignments: [
              { device: { ident: 'dev-1', provider: null, providerDeviceId: null } },
            ],
          },
        ],
      },
    },
  } as unknown as FastifyInstance;
}

describe('getFleetHealth', () => {
  it.each([
    ['zoneless, as ClickHouse renders DateTime64', '2026-08-26 10:00:00.000'],
    ['zoned', '2026-08-26T10:00:00.000Z'],
  ])('reads a last message %s as UTC', async (_, lastSeen) => {
    const health = await getFleetHealth(build(lastSeen), 'org_1', 7);

    expect(health.freshness).toEqual([
      expect.objectContaining({ ident: 'dev-1', lastSeen: '2026-08-26T10:00:00.000Z' }),
    ]);
  });
});
