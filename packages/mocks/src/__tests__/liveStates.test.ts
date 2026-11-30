import { describe, expect, it } from 'vitest';
import { vehicleListRows } from '../handlers/listRows';
import { fleetLive, fleetSummary } from '../live';
import { eventTypes } from '../operations';

/** The demo's live states: configured beside derived, and never an engine on a trailer. */
describe('demo live states', () => {
  const live = fleetLive();

  it('names every active state in the catalog', () => {
    const catalog = new Set(live.states.map((state) => state.slug));
    for (const row of live.vehicles) {
      for (const state of row.activeStates) expect(catalog.has(state.slug)).toBe(true);
      expect(row.primaryState?.slug).toBe(row.activeStates[0]?.slug);
    }
  });

  it('shows a configured state on some unit, outranking its motion state', () => {
    const door = live.vehicles.filter((row) => row.primaryState?.slug === 'door-open');
    expect(door.length).toBeGreaterThan(0);
    for (const row of door) expect(row.activeStates.length).toBeGreaterThan(1);
  });

  it('never puts a towed asset in an engine state', () => {
    const towed = live.vehicles.filter((row) => row.assetClass === 'UNPOWERED');
    expect(towed.length).toBeGreaterThan(0);
    for (const row of towed) {
      expect(row.status).not.toBe('idle');
      expect(row.activeStates.map((state) => state.slug)).not.toContain('idling');
    }
  });

  it('filters the vehicle list by state, and by the old status', () => {
    const list = (query: string) =>
      vehicleListRows(new Request(`http://demo.local/api/v1/vehicles?${query}`)).map((v) => v.id);
    const door = fleetLive({ states: ['door-open'] }).vehicles.map((row) => row.id);
    expect(list('state=door-open').sort()).toEqual([...door].sort());
    const moving = fleetLive({ status: 'moving' }).vehicles.map((row) => row.id);
    expect(list('status=moving').sort()).toEqual([...moving].sort());
  });

  it('filters by several states as any of them, comma-joined or repeated', () => {
    const list = (query: string) =>
      vehicleListRows(new Request(`http://demo.local/api/v1/vehicles?${query}`)).map((v) => v.id);
    const door = fleetLive({ states: ['door-open'] }).vehicles.map((row) => row.id);
    const moving = fleetLive({ states: ['moving'] }).vehicles.map((row) => row.id);
    const either = [...new Set([...door, ...moving])].sort();
    expect(either.length).toBeGreaterThan(Math.max(door.length, moving.length));
    expect(list('state=door-open,moving').sort()).toEqual(either);
    expect(list('state=door-open&state=moving').sort()).toEqual(either);
  });

  it('filters by the held panic button, a POINT state, like any other', () => {
    const list = (query: string) =>
      vehicleListRows(new Request(`http://demo.local/api/v1/vehicles?${query}`)).map((v) => v.id);
    const panic = fleetLive({ states: ['panic-button'] }).vehicles.map((row) => row.id);
    expect(panic.length).toBeGreaterThan(0);
    expect(list('state=panic-button').sort()).toEqual([...panic].sort());
    const type = eventTypes.find((candidate) => candidate.slug === 'panic-button');
    expect(type && 'stateMode' in type ? type.stateMode : null).toBe('POINT');
  });

  it('lists every configured state in Event setup, under the same name', () => {
    const derived = new Set(['moving', 'idling', 'parked', 'offline']);
    for (const state of live.states.filter((entry) => !derived.has(entry.slug))) {
      expect(eventTypes.find((type) => type.slug === state.slug)?.name).toBe(state.name);
    }
  });

  it('counts the summary per state off the live board, a trailer never idling', () => {
    const { stateCounts, total } = fleetSummary();
    const board = fleetLive();
    expect(stateCounts.map((state) => state.slug)).toEqual(live.states.map((state) => state.slug));
    const count = (slug: string) => stateCounts.find((state) => state.slug === slug)?.count ?? 0;
    const holding = (slug: string) =>
      board.vehicles.filter((row) => row.activeStates.some((state) => state.slug === slug));
    expect(count('door-open')).toBe(holding('door-open').length);
    expect(holding('idling').every((row) => row.assetClass !== 'UNPOWERED')).toBe(true);
    expect(count('idling')).toBe(holding('idling').length);
    // Every unit is in exactly one derived state.
    const derived = ['moving', 'idling', 'parked', 'offline'].map(count);
    expect(derived.reduce((sum, value) => sum + value, 0)).toBe(total);
  });
});
