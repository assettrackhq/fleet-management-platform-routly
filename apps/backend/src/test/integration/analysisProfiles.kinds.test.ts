import { expect, it } from 'vitest';
import { describeIntegration, useProfilesOrg } from './analysisProfiles.fixtures.js';

describeIntegration('Analysis Profiles API Integration', () => {
  const ctx = useProfilesOrg('kinds');
  const { put, resolved } = ctx;

  it('rejects a config the layer schema does not accept', async () => {
    const res = await put({
      kind: 'trip',
      scope: 'ORGANIZATION',
      config: { speedThreshold: -5 },
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('accepts the fuel module now that FuelCalculator reads it (#114)', async () => {
    const res = await put({
      kind: 'fuel',
      scope: 'ORGANIZATION',
      config: { minDrainLiters: 8 },
    });
    expect(res.statusCode).toBe(200);
  });

  it('refuses a fuel setting outside what a tank can do', async () => {
    const res = await put({
      kind: 'fuel',
      scope: 'ORGANIZATION',
      config: { maxDrainRateLps: 21 },
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  /**
   * The engine reads this ladder in production, so an override here changes
   * what a fleet's intervals mean. Until it was accepted, the only way to
   * retune a calculator was to write the row in psql.
   */
  it('overrides one calculator threshold without restating the bundle', async () => {
    const res = await put({
      kind: 'calculators',
      scope: 'ORGANIZATION',
      config: {
        speeding: {
          slug: 'speeding',
          name: 'Speeding',
          severity: 'HIGH',
          isEnabled: true,
          partitionBy: null,
          // A city fleet on 50 km/h roads, not the shipped 90.
          selectors: [{ type: 'expression', expr: '$speed > 60' }],
          behavior: {
            minActiveS: 10,
            maxActiveS: null,
            maxInactiveS: 5,
            minDurationS: 10,
            maxDurationS: null,
            minDistanceKm: null,
          },
          counters: [{ type: 'duration', as: 'duration' }],
          notifications: { onStart: null, onEnd: {} },
        },
      },
    });

    expect(res.statusCode).toBe(200);

    const effective = (await resolved(ctx.vanId, 'calculators')).config;
    expect(effective.speeding.selectors[0].expr).toBe('$speed > 60');
    // The rest of the bundle survives: overriding speeding must not delete the
    // idle calculator, which merging by document rather than by slug would.
    expect(effective.idle).toBeDefined();
    expect(effective.parking).toBeDefined();
  });

  it('rejects a calculator document that could not run', async () => {
    // No selectors at all: the engine would have a rule that is always active,
    // which is a vehicle permanently inside an interval that never closes.
    const res = await put({
      kind: 'calculators',
      scope: 'ORGANIZATION',
      config: { broken: { slug: 'broken', name: 'Broken', selectors: [] } },
    });

    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('stores a scoring profile a reefer fleet would actually want', async () => {
    const res = await put({
      kind: 'scoring',
      scope: 'GROUP',
      groupId: ctx.reefersGroupId,
      // Idling is what the load requires, so it should barely count.
      config: {
        idling: { goodRatio: 0.4, poorRatio: 0.95 },
        weights: { fuel: 0.45, idling: 0.05, harsh: 0.25, speeding: 0.2, rpm: 0.05 },
      },
    });
    expect(res.statusCode).toBe(200);

    const body = await ctx.app
      .inject({
        method: 'GET' as const,
        url: `/v1/analysis-profiles/resolved/${ctx.reeferId}?kind=scoring`,
        headers: ctx.headers(),
      })
      .then((r) => r.json());

    expect(body.config.idling).toEqual({ goodRatio: 0.4, poorRatio: 0.95 });
    expect(body.config.weights.idling).toBe(0.05);
    // The van is in the parent group and keeps the shipped bands.
    const van = await ctx.app
      .inject({
        method: 'GET' as const,
        url: `/v1/analysis-profiles/resolved/${ctx.vanId}?kind=scoring`,
        headers: ctx.headers(),
      })
      .then((r) => r.json());
    expect(van.config.idling.poorRatio).toBe(0.5);
  });

  it('returns a scope to what it inherits when the override is deleted', async () => {
    await put({ kind: 'trip', scope: 'ORGANIZATION', config: { speedThreshold: 6 } });
    const created = await put({
      kind: 'trip',
      scope: 'VEHICLE',
      vehicleId: ctx.vanId,
      config: { speedThreshold: 11 },
    });
    expect((await resolved(ctx.vanId)).config.speedThreshold).toBe(11);

    const del = await ctx.app.inject({
      method: 'DELETE' as const,
      url: `/v1/analysis-profiles/${created.json().id}`,
      headers: ctx.headers(),
    });
    expect(del.statusCode).toBe(200);

    // Falls back to the organisation, not to the shipped default.
    expect((await resolved(ctx.vanId)).config.speedThreshold).toBe(6);
  });
});
