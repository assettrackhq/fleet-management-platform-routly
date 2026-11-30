import { describe, expect, it } from 'vitest';
import { actionMatches as ruleMatches } from '../matching.js';
import { ANYWHERE, DEPOT, event, rule } from './matching.fixtures.js';

describe('ruleMatches', () => {
  it('matches an unscoped rule on its event type', () => {
    expect(ruleMatches(rule(), event(), ANYWHERE)).toBe(true);
  });

  it('ignores a different event type', () => {
    expect(ruleMatches(rule(), event({ type: 'FUEL_DRAIN' }), ANYWHERE)).toBe(false);
  });

  it('matches a rule made in the interface, which stores the slug', () => {
    const speeding = rule({ trigger: 'START' });
    expect(ruleMatches(speeding, event({ type: 'SPEEDING_START' }), ANYWHERE)).toBe(true);
    // The close of the same episode is not a second incident.
    expect(ruleMatches(speeding, event({ type: 'SPEEDING_END' }), ANYWHERE)).toBe(false);

    const braking = rule({ EventType: { slug: 'harsh_braking' }, trigger: 'START' });
    expect(ruleMatches(braking, event({ type: 'HARSH_BRAKING' }), ANYWHERE)).toBe(true);
    expect(ruleMatches(braking, event({ type: 'HARSH_CORNERING' }), ANYWHERE)).toBe(false);

    // A custom slug is hyphenated; its events are written with underscores.
    const door = rule({ EventType: { slug: 'door-open' }, trigger: 'START' });
    expect(ruleMatches(door, event({ type: 'DOOR_OPEN' }), ANYWHERE)).toBe(true);
  });

  it('fires on the close, or on both ends, when the action asks for it', () => {
    const closing = rule({ trigger: 'END' });
    expect(ruleMatches(closing, event({ type: 'SPEEDING_END' }), ANYWHERE)).toBe(true);
    expect(ruleMatches(closing, event({ type: 'SPEEDING_START' }), ANYWHERE)).toBe(false);

    const both = rule({ trigger: 'BOTH' });
    expect(ruleMatches(both, event({ type: 'SPEEDING_START' }), ANYWHERE)).toBe(true);
    expect(ruleMatches(both, event({ type: 'SPEEDING_END' }), ANYWHERE)).toBe(true);
  });

  it('ignores a disabled rule', () => {
    expect(ruleMatches(rule({ isEnabled: false }), event(), ANYWHERE)).toBe(false);
  });

  it('honours a vehicle scope', () => {
    const scoped = rule({ vehicleIds: ['v2'] });

    expect(ruleMatches(scoped, event({ vehicleId: 'v1' }), ANYWHERE)).toBe(false);
    expect(ruleMatches(scoped, event({ vehicleId: 'v2' }), ANYWHERE)).toBe(true);
  });

  it('treats vehicle and group scope as a union, not an intersection', () => {
    // A rule naming both should fire for a vehicle in either list. Intersecting
    // would read as "vehicles in this group" and match nothing whenever the two
    // do not overlap — the silent-never-fires failure.
    const scoped = rule({ vehicleIds: ['v9'], groupIds: ['g1'] });

    expect(ruleMatches(scoped, event({ vehicleId: 'v1' }), { ...ANYWHERE, groupId: 'g1' })).toBe(
      true
    );
    expect(ruleMatches(scoped, event({ vehicleId: 'v9' }), { ...ANYWHERE, groupId: 'g2' })).toBe(
      true
    );
    expect(ruleMatches(scoped, event({ vehicleId: 'v1' }), { ...ANYWHERE, groupId: 'g2' })).toBe(
      false
    );
  });

  it('matches a geofence scope by the id the event carries', () => {
    const scoped = rule({
      EventType: { slug: 'geofence_enter' },
      trigger: 'START',
      geofenceIds: ['gf-1'],
    });
    const entered = event({
      type: 'GEOFENCE_ENTER',
      // Already metres past the boundary by the time the position was written.
      lat: -33.86,
      lon: 151.2,
      data: { geofenceId: 'gf-1' },
    });

    expect(ruleMatches(scoped, entered, ANYWHERE)).toBe(true);
  });

  it('falls back to geometry when the event names no geofence', () => {
    const scoped = rule({ geofenceIds: ['gf-1'] });

    expect(ruleMatches(scoped, event(), { groupId: null, geofences: [DEPOT] })).toBe(true);
    expect(
      ruleMatches(scoped, event({ lat: -33.86, lon: 151.2 }), {
        groupId: null,
        geofences: [DEPOT],
      })
    ).toBe(false);
  });

  it('does not fire a zone-scoped rule for an event with no position', () => {
    const scoped = rule({ geofenceIds: ['gf-1'] });

    expect(
      ruleMatches(scoped, event({ lat: null, lon: null }), { groupId: null, geofences: [DEPOT] })
    ).toBe(false);
  });
});
