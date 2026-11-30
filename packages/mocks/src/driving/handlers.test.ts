import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';
import { logbook } from '../timeline.js';

/** The demo routes the driving screens read beyond the analytics rollups. */
describe('driving demo handlers', () => {
  beforeAll(() => server.listen());
  afterAll(() => server.close());

  it('answers the one-trip score with a number, not the generic fallback', async () => {
    const res = await fetch(`http://demo.local/api/v1/trips/${logbook[0].id}/driving-score`);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toHaveProperty('tripId');
    expect(typeof body.cost).toBe('number');
    expect(body).toHaveProperty('criteria');
  });

  it('lists the scoring calculators for the settings panel', async () => {
    const res = await fetch('http://demo.local/api/v1/analysis-profiles?kind=calculators');
    const body = (await res.json()) as {
      kind: string;
      effective: Record<string, { name: string; scoring: { tiers: unknown[] } | null }>;
    };
    expect(body.kind).toBe('calculators');
    const scored = Object.entries(body.effective).filter(([, c]) => c.scoring);
    expect(scored.map(([slug]) => slug)).toEqual([
      'speeding',
      'harsh-acceleration',
      'harsh-braking',
      'harsh-cornering',
    ]);
    for (const [, calc] of scored) expect(calc.scoring?.tiers.length).toBeGreaterThan(0);
  });
});
