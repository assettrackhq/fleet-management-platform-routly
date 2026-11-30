import { describe, expect, it } from 'vitest';
import { alertRefine, alertScope } from '../../../services/alerts/where.js';
import { alertListQuery } from '../schemas.js';

const ORG = 'org_1';
const VEHICLE = 'd6245311-5f9d-5998-a1d3-d086525a22c7';

describe('alert list query', () => {
  it('reads comma-separated filters as lists, and a single value as a list of one', () => {
    const query = alertListQuery.parse({
      severity: 'HIGH,CRITICAL',
      type: 'FUEL_DRAIN',
      vehicleId: VEHICLE,
      state: 'open',
    });
    expect(query.severity).toEqual(['HIGH', 'CRITICAL']);
    expect(query.type).toEqual(['FUEL_DRAIN']);
    expect(query.vehicleId).toEqual([VEHICLE]);
  });

  it('refuses a severity that does not exist', () => {
    expect(alertListQuery.safeParse({ severity: 'HIGH,URGENT' }).success).toBe(false);
  });
});

describe('alert filters', () => {
  it('counts acknowledged alerts as open, and an explicit status wins over the state', () => {
    const open = alertScope(ORG, alertListQuery.parse({ state: 'open' }), null);
    expect(open.status).toEqual({ in: ['NEW', 'ACKNOWLEDGED'] });
    const exact = alertScope(ORG, alertListQuery.parse({ state: 'open', status: 'NEW' }), null);
    expect(exact.status).toBe('NEW');
    expect(alertScope(ORG, alertListQuery.parse({ state: 'resolved' }), null).status).toBe(
      'RESOLVED'
    );
  });

  it('keeps a grant as the scope, so a vehicle filter can only narrow it', () => {
    const query = alertListQuery.parse({ vehicleId: VEHICLE });
    expect(alertScope(ORG, query, ['other']).vehicleId).toEqual({ in: ['other'] });
    expect(alertRefine(query)).toContainEqual({ vehicleId: { in: [VEHICLE] } });
  });

  it('searches the title, the message and the vehicle, ignoring case', () => {
    const [clause] = alertRefine(alertListQuery.parse({ q: '  scania ' }));
    expect(clause?.OR).toHaveLength(4);
    expect(clause?.OR?.[2]).toEqual({
      Vehicle: { name: { contains: 'scania', mode: 'insensitive' } },
    });
  });
});
