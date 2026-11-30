import type { TFunction } from 'i18next';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { TripResponse } from '@/lib/api';
import { buildTripColumns, tripColumnGroups, tripsSpanDays } from '../tripColumns';

const t = ((key: string) => key) as TFunction;
const onTypeChange = vi.fn();

function deps(selectedIds: string[] = [], pageIds: string[] = ['t1', 't2'], withDate = false) {
  return {
    listKey: 'trips~abc',
    onTypeChange,
    selectedIds: new Set(selectedIds),
    onToggleSelect: vi.fn(),
    onToggleSelectPage: vi.fn(),
    pageIds,
    withDate,
  };
}

const row = { id: 't1', vehicle: { id: 'v1', name: 'Truck', plateNumber: 'T1' } } as TripResponse;

/**
 * The logbook's contract with the shared table: stable keys, server sort
 * keys where the backend orders, and a first column that identifies the row
 * so the chooser can never hide it.
 */
describe('trip columns', () => {
  it('names every column once, starting with the selection', () => {
    const keys = buildTripColumns(t, deps()).map((column) => column.key);

    expect(keys[0]).toBe('select');
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('notesCount');
  });

  it('sorts on the server exactly where the backend orders', () => {
    const sortable = new Map(
      buildTripColumns(t, deps())
        .filter((column) => column.sortable)
        .map((column) => [column.key, column.key])
    );

    // Mirrors GET /v1/trips `sort`: anything else would reshuffle a page.
    expect([...sortable.keys()].sort()).toEqual(
      ['distance', 'duration', 'endTime', 'maxSpeed', 'startTime'].sort()
    );
    // No index can serve these with the id, so the keyset list does not order by
    // them: joined (vehicle, driver), on trip_detail (type, from, to), nullable
    // (fuel) or computed (average speed, score).
    for (const key of [
      'vehicle',
      'driver',
      'tripType',
      'from',
      'to',
      'fuelUsed',
      'avgSpeed',
      'score',
    ]) {
      expect(sortable.has(key), key).toBe(false);
    }
  });

  it('groups every column under a known band', () => {
    const groups = new Set(tripColumnGroups(t).map((group) => group.id));
    for (const column of buildTripColumns(t, deps())) {
      if (column.key === 'select') continue;
      expect(groups.has(column.group ?? ''), column.key).toBe(true);
    }
  });

  it('opens the full page carrying the list', () => {
    const start = buildTripColumns(t, deps()).find((column) => column.key === 'startTime');
    expect(start?.href?.(row)).toBe('/dashboard/trips/t1?list=trips~abc');
  });

  it('hides the notes count until asked for', () => {
    const notes = buildTripColumns(t, deps()).find((column) => column.key === 'notesCount');
    expect(notes?.defaultVisible).toBe(false);
  });

  it('keeps the unsortable score out of the default columns', () => {
    const score = buildTripColumns(t, deps()).find((column) => column.key === 'score');
    expect(score?.defaultVisible).toBe(false);
  });

  it('hides Fuel used until asked for, since few trips carry a figure', () => {
    const fuel = buildTripColumns(t, deps()).find((column) => column.key === 'fuelUsed');
    expect(fuel?.sortable).toBeFalsy();
    expect(fuel?.defaultVisible).toBe(false);
  });

  describe('Start and End', () => {
    // Local wall-clock times, so the assertions hold in any test machine's zone.
    const start = new Date(2026, 9, 26, 14, 5, 7).toISOString();
    const end = new Date(2026, 9, 26, 14, 40, 9).toISOString();
    const nextDay = new Date(2026, 9, 27, 0, 15, 0).toISOString();
    const trip = { ...row, startTime: start, endTime: end } as TripResponse;
    const CLOCK = /\d{2}:\d{2}:\d{2}/;
    const DATE = /\d{1,2}[./]\d{1,2}[./]\d{4}/;

    function cell(key: string, withDate: boolean): string {
      const column = buildTripColumns(t, deps([], ['t1'], withDate)).find((c) => c.key === key);
      return renderToStaticMarkup(column?.render(trip));
    }

    it('shows the time of day, without the date while the list stays on one day', () => {
      for (const key of ['startTime', 'endTime']) {
        expect(cell(key, false), key).toMatch(CLOCK);
        expect(cell(key, false), key).not.toMatch(DATE);
      }
    });

    it('adds the date once the list spans more than one day', () => {
      for (const key of ['startTime', 'endTime']) {
        expect(cell(key, true), key).toMatch(CLOCK);
        expect(cell(key, true), key).toMatch(DATE);
      }
    });

    it('puts End on the phone card beside Start', () => {
      const columns = buildTripColumns(t, deps());
      for (const key of ['startTime', 'endTime']) {
        expect(columns.find((c) => c.key === key)?.mobile, key).toBe('primary');
      }
    });

    it('counts a day by start and end alike', () => {
      expect(tripsSpanDays([])).toBe(false);
      expect(tripsSpanDays([{ startTime: start, endTime: end }])).toBe(false);
      expect(tripsSpanDays([{ startTime: start, endTime: nextDay }])).toBe(true);
      expect(
        tripsSpanDays([
          { startTime: start, endTime: end },
          { startTime: nextDay, endTime: nextDay },
        ])
      ).toBe(true);
    });
  });
});
