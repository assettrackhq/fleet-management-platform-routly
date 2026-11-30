import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { checkCommandSafety, MAX_IMMOBILISE_SPEED_KMH } from '../safety.js';

/**
 * The rule that is not about permissions.
 *
 * Every case here is a way for "stop the engine" to reach a vehicle that is
 * moving: it is doing 60, it went quiet ten minutes ago, it has never reported
 * at all. The role check cannot help with any of them, which is the point of
 * having this at all.
 */

function fleet(position: { speed: number; timestamp: string } | null) {
  return {
    telemetry: { getLatestPositionByIdent: async () => position },
  } as unknown as FastifyInstance;
}

const now = () => new Date().toISOString();

describe('stopping the engine', () => {
  it('goes through on a stationary vehicle', async () => {
    const verdict = await checkCommandSafety(
      fleet({ speed: 0, timestamp: now() }),
      'ENGINE_STOP',
      '358'
    );
    expect(verdict.isAllowed).toBe(true);
  });

  it('tolerates GPS jitter on a parked vehicle', async () => {
    // A stationary tracker reports a km/h or two of noise. A rule that fires on
    // that is a rule nobody can use.
    const verdict = await checkCommandSafety(
      fleet({ speed: MAX_IMMOBILISE_SPEED_KMH - 1, timestamp: now() }),
      'ENGINE_STOP',
      '358'
    );
    expect(verdict.isAllowed).toBe(true);
  });

  it('is refused at speed, and says the speed', async () => {
    const verdict = await checkCommandSafety(
      fleet({ speed: 62, timestamp: now() }),
      'ENGINE_STOP',
      '358'
    );
    expect(verdict.isAllowed).toBe(false);
    expect(verdict.reason).toContain('62');
  });

  it('is refused on a stale reading, because quiet is not stopped', async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const verdict = await checkCommandSafety(
      fleet({ speed: 0, timestamp: tenMinutesAgo }),
      'ENGINE_STOP',
      '358'
    );
    expect(verdict.isAllowed).toBe(false);
    expect(verdict.reason).toContain('minutes old');
  });

  it('is refused when the vehicle has never reported', async () => {
    const verdict = await checkCommandSafety(fleet(null), 'ENGINE_STOP', '358');
    expect(verdict.isAllowed).toBe(false);
  });

  it('is refused when the vehicle has no ident to look up', async () => {
    const verdict = await checkCommandSafety(
      fleet({ speed: 0, timestamp: now() }),
      'ENGINE_STOP',
      null
    );
    expect(verdict.isAllowed).toBe(false);
  });
});

describe('everything else', () => {
  it('is not gated on speed', async () => {
    // Resuming the engine, asking for a position and rebooting a tracker are
    // all safe at 90 km/h, and refusing them there would be theatre.
    const moving = fleet({ speed: 90, timestamp: now() });
    for (const type of ['ENGINE_RESUME', 'REQUEST_POSITION', 'REBOOT', 'OUTPUT_ON'] as const) {
      expect((await checkCommandSafety(moving, type, '358')).isAllowed).toBe(true);
    }
  });
});

describe('a reading stored as zone-less UTC text', () => {
  const unzoned = (ageMs: number) =>
    new Date(Date.now() - ageMs).toISOString().replace('T', ' ').slice(0, 23);

  // `new Date('2026-01-01 12:00:00.000')` is local time, so a host at UTC+2
  // would call a reading from a minute ago two hours and one minute old.
  for (const zone of ['Europe/Berlin', 'America/Los_Angeles']) {
    it(`judges its age by UTC when the host runs in ${zone}`, async () => {
      vi.stubEnv('TZ', zone);
      try {
        const fresh = await checkCommandSafety(
          fleet({ speed: 0, timestamp: unzoned(60_000) }),
          'ENGINE_STOP',
          '358'
        );
        expect(fresh.isAllowed).toBe(true);

        const stale = await checkCommandSafety(
          fleet({ speed: 0, timestamp: unzoned(10 * 60_000) }),
          'ENGINE_STOP',
          '358'
        );
        expect(stale.isAllowed).toBe(false);
        expect(stale.reason).toContain('10 minutes');
      } finally {
        vi.unstubAllEnvs();
      }
    });
  }

  it('refuses a reading whose time cannot be read', async () => {
    const verdict = await checkCommandSafety(
      fleet({ speed: 0, timestamp: 'garbage' }),
      'ENGINE_STOP',
      '358'
    );
    expect(verdict.isAllowed).toBe(false);
  });
});
