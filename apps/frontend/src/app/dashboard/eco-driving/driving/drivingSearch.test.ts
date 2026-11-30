import { describe, expect, it } from 'vitest';
import { objectsParamsOf, violationsParamsOf, violationsPatchToSearch } from './drivingSearch';

const base = { from: '2026-09-29', to: '2026-10-06', tab: 'violations' as const };

describe('drivingSearch', () => {
  it('writes a violations criterion pick under its own key', () => {
    expect(violationsPatchToSearch({ criteria: ['speeding'] })).toEqual({ vcriteria: 'speeding' });
    expect(violationsPatchToSearch({ severity: ['HIGH'] })).toEqual({ severity: 'HIGH' });
    expect(violationsPatchToSearch({ minValue: undefined })).toEqual({ minValue: undefined });
  });

  it('never lets the violations filter rescore the ranking', () => {
    const search = { ...base, ...violationsPatchToSearch({ criteria: ['speeding'] }) };
    expect(violationsParamsOf(search).criteria).toEqual(['speeding']);
    expect(objectsParamsOf(search).criteria).toEqual([]);
  });

  it('keeps the ranking criteria out of the violations feed', () => {
    const search = { ...base, criteria: 'harsh-braking' };
    expect(objectsParamsOf(search).criteria).toEqual(['harsh-braking']);
    expect(violationsParamsOf(search).criteria).toEqual([]);
  });
});
