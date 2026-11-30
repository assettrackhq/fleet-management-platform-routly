import { describe, expect, it } from 'vitest';
import { dedupeKeyFor, dedupeUntilFor } from '../matching.js';
import { event, rule } from './matching.fixtures.js';

describe('dedupeKeyFor', () => {
  it('gives two events in the same window the same key', () => {
    const a = dedupeKeyFor(rule(), event({ timestamp: new Date('2026-08-26T10:00:00Z') }));
    const b = dedupeKeyFor(rule(), event({ timestamp: new Date('2026-08-26T10:04:00Z') }));

    expect(a).toBe(b);
  });

  it('separates two vehicles doing the same thing', () => {
    const a = dedupeKeyFor(rule(), event({ vehicleId: 'v1' }));
    const b = dedupeKeyFor(rule(), event({ vehicleId: 'v2' }));

    expect(a).not.toBe(b);
  });

  it('separates two zones for one vehicle', () => {
    const a = dedupeKeyFor(rule(), event({ data: { geofenceId: 'gf-1' } }));
    const b = dedupeKeyFor(rule(), event({ data: { geofenceId: 'gf-2' } }));

    expect(a).not.toBe(b);
  });

  it('separates two service plans overdue on one vehicle', () => {
    const overdue = (planId: string) =>
      event({ type: 'MAINTENANCE_OVERDUE', data: { planId, status: 'OVERDUE' } });

    expect(dedupeKeyFor(rule(), overdue('plan-oil'))).not.toBe(
      dedupeKeyFor(rule(), overdue('plan-brakes'))
    );
  });

  it('separates two documents expiring on one vehicle', () => {
    const expiring = (documentKey: string) =>
      event({ type: 'DOCUMENT_EXPIRING', data: { documentKey } });

    expect(dedupeKeyFor(rule(), expiring('vehicle-insurance:v1'))).not.toBe(
      dedupeKeyFor(rule(), expiring('vehicle-inspection:v1'))
    );
  });

  it('keeps the key of everything that is neither a zone nor a plan', () => {
    // Keys already in the table must keep meaning what they meant.
    expect(dedupeKeyFor(rule(), event({ data: { planId: 'not-maintenance' } }))).toBe(
      'rule-1:v1::5959128'
    );
    expect(dedupeKeyFor(rule(), event({ data: { geofenceId: 'gf-1' } }))).toBe(
      'rule-1:v1:gf-1:5959128'
    );
  });

  it('gives every event its own key when suppression is off', () => {
    const off = rule({ dedupeWindowSec: 0 });
    const a = dedupeKeyFor(off, event({ id: 'evt-1' }));
    const b = dedupeKeyFor(off, event({ id: 'evt-2' }));

    expect(a).not.toBe(b);
  });

  it('lets a later window through', () => {
    const a = dedupeKeyFor(rule(), event({ timestamp: new Date('2026-08-26T10:00:00Z') }));
    const b = dedupeKeyFor(rule(), event({ timestamp: new Date('2026-08-26T10:06:00Z') }));

    expect(a).not.toBe(b);
  });
});

describe('dedupeUntilFor', () => {
  it('ends the window at the bucket boundary, not at the event', () => {
    const until = dedupeUntilFor(rule(), event({ timestamp: new Date('2026-08-26T10:01:00Z') }));

    expect(until.toISOString()).toBe('2026-08-26T10:05:00.000Z');
  });

  it('expires immediately when suppression is off', () => {
    const at = new Date('2026-08-26T10:01:00Z');

    expect(dedupeUntilFor(rule({ dedupeWindowSec: 0 }), event({ timestamp: at }))).toEqual(at);
  });
});
