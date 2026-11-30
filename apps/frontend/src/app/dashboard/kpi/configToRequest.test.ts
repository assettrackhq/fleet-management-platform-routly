import { describe, expect, it } from 'vitest';
import type { CardConfig } from './types';
import { configToRequest } from './utils';

const base: CardConfig = {
  id: 'c1',
  title: 'Driving score',
  vizType: 'horizontalBar',
  metric: 'drivingScore',
  grouping: 'byDriver',
  cardWidth: 6,
  dateRange: { from: '2026-09-29', to: '2026-10-06' },
  filters: {},
  createdAt: '2026-10-01',
  updatedAt: '2026-10-01',
};

describe('configToRequest', () => {
  it('sends the driving metric to the driving family, grouped by driver', () => {
    const request = configToRequest(base);
    expect(request.reportType).toBe('DRIVING_SCORE');
    expect(request.rowGroupBy).toBe('DRIVER');
    expect(request.columns).toBeUndefined();
  });

  it('keeps ordinary metrics on the objects family', () => {
    const request = configToRequest({ ...base, metric: 'tripCount' });
    expect(request.reportType).toBe('OBJECTS');
    expect(request.columns).toEqual(['tripCount']);
  });
});
