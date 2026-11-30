import { describe, expect, it } from 'vitest';
import { planOfflineTransitions } from '../plan.js';

const NOW = new Date('2026-10-14T12:00:00Z');
const MIN = 60_000;
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * MIN);

function plan(args: {
  lastSeen?: Record<string, Date | null>;
  open?: Array<{ id: string; vehicleId: string; begin: Date }>;
  thresholds?: Record<string, number>;
}) {
  const vehicles = [
    { id: 'v1', ident: 'i1', organizationId: 'org-a' },
    { id: 'v2', ident: 'i2', organizationId: 'org-b' },
  ];
  const positions = new Map(
    Object.entries(args.lastSeen ?? {})
      .filter((entry): entry is [string, Date] => entry[1] !== null)
      .map(([ident, timestamp]) => [ident, { timestamp, lat: 59.3, lon: 18.1 }])
  );
  return planOfflineTransitions({
    vehicles,
    open: args.open ?? [],
    positions,
    thresholdsMs: new Map(
      Object.entries(args.thresholds ?? { 'org-a': 10 * MIN, 'org-b': 10 * MIN })
    ),
    now: NOW,
  });
}

describe('planOfflineTransitions', () => {
  it('opens past the threshold, dated to the last message', () => {
    const result = plan({ lastSeen: { i1: ago(11), i2: ago(9) } });
    expect(result.opens).toEqual([
      { vehicleId: 'v1', begin: ago(11), lat: 59.3, lon: 18.1, thresholdMs: 10 * MIN, alert: true },
    ]);
    expect(result.closes).toEqual([]);
  });

  it("reads each organisation's own threshold", () => {
    const result = plan({
      lastSeen: { i1: ago(20), i2: ago(20) },
      thresholds: { 'org-a': 30 * MIN, 'org-b': 15 * MIN },
    });
    expect(result.opens.map((row) => row.vehicleId)).toEqual(['v2']);
  });

  it('opens an old silence without alerting, so a deploy does not storm the rules', () => {
    // Crossed the 10-minute threshold exactly 10 minutes ago: still alerts.
    // A minute earlier, or three days earlier: opens silently.
    const result = plan({ lastSeen: { i1: ago(20), i2: ago(3 * 24 * 60) } });
    expect(result.opens.map((row) => [row.vehicleId, row.begin, row.alert])).toEqual([
      ['v1', ago(20), true],
      ['v2', ago(3 * 24 * 60), false],
    ]);
    expect(plan({ lastSeen: { i1: ago(21) } }).opens[0]?.alert).toBe(false);
  });

  it('leaves a tracker that never reported alone', () => {
    expect(plan({ lastSeen: {} }).opens).toEqual([]);
  });

  it('does not reopen a vehicle that is already offline', () => {
    const result = plan({
      lastSeen: { i1: ago(30) },
      open: [{ id: 'a1', vehicleId: 'v1', begin: ago(30) }],
    });
    expect(result).toEqual({ opens: [], closes: [] });
  });

  it('closes a row the webhook missed, and opens the next silence', () => {
    const back = plan({
      lastSeen: { i1: ago(1) },
      open: [{ id: 'a1', vehicleId: 'v1', begin: ago(30) }],
    });
    expect(back).toEqual({ opens: [], closes: [{ id: 'a1', end: ago(1) }] });

    const silentAgain = plan({
      lastSeen: { i1: ago(12) },
      open: [{ id: 'a1', vehicleId: 'v1', begin: ago(30) }],
    });
    expect(silentAgain.closes).toEqual([{ id: 'a1', end: ago(12) }]);
    expect(silentAgain.opens.map((row) => row.begin)).toEqual([ago(12)]);
  });
});
