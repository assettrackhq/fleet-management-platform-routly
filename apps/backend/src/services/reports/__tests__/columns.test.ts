import { describe, expect, it } from 'vitest';
import { getColumns } from '../columns.js';
import { calculateTotals } from '../objectsHelpers.js';
import type { ObjectsReport } from '../types.js';

const objects: ObjectsReport = {
  type: 'OBJECTS',
  config: {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: [],
    columns: [],
    from: new Date('2026-09-01T00:00:00Z'),
    to: new Date('2026-09-30T00:00:00Z'),
  },
  rows: [],
  totals: calculateTotals([]),
  generatedAt: new Date('2026-10-01T00:00:00Z'),
};

describe('columns a saved selection names', () => {
  it('exports the viewer selection in exactly its requested order', () => {
    expect(getColumns(objects, ['tripCount', 'vehicleName']).map((col) => col.key)).toEqual([
      'tripCount',
      'vehicleName',
    ]);
  });
  it('reads the retired avgSpeed column as the eco score in its place', () => {
    expect(getColumns(objects, ['vehicleName', 'avgSpeed']).map((col) => col.key)).toEqual([
      'vehicleName',
      'ecoScore',
    ]);
  });

  it('still exports a column when avgSpeed was the only one chosen', () => {
    expect(getColumns(objects, ['avgSpeed']).map((col) => col.key)).toEqual(['ecoScore']);
  });
});
