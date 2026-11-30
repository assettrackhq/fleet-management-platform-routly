import { describe, expect, it } from 'vitest';
import { recordListQuery } from '../recordList';

describe('recordListQuery', () => {
  it('writes the filters and order, not the paging', () => {
    expect(
      recordListQuery({
        page: 3,
        limit: 25,
        withDrivingScore: true,
        sort: 'distance',
        dir: 'asc',
        vehicleIds: ['v1', 'v2'],
        minDistance: 0,
      })
    ).toBe('dir=asc&minDistance=0&sort=distance&vehicleIds=v1%2Cv2');
  });

  it('drops what is not set, so one filter set writes one URL', () => {
    expect(
      recordListQuery({ search: '', status: undefined, groupId: null, tripTypes: [], sort: 'name' })
    ).toBe('sort=name');
    expect(recordListQuery({ dir: 'asc', sort: 'name' })).toBe(
      recordListQuery({ sort: 'name', dir: 'asc' })
    );
  });
});
