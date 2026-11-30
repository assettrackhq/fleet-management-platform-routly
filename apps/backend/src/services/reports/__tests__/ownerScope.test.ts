import { describe, expect, it } from 'vitest';
import { intersectReportScope } from '../ownerScope.js';

/**
 * A scheduled report runs as its owner: the stored scope cut down to what the
 * owner may see now, and never an empty filter that reads as "everything".
 */
describe('a scheduled report’s scope', () => {
  it('leaves an unrestricted owner’s scope as saved', () => {
    expect(intersectReportScope({ vehicleIds: ['v1'] }, null, null)).toEqual({
      vehicleIds: ['v1'],
      groupIds: undefined,
    });
  });

  it('covers only the granted vehicles when the config names none', () => {
    expect(intersectReportScope({}, ['v1', 'v2'], [])).toEqual({
      vehicleIds: ['v1', 'v2'],
      groupIds: undefined,
    });
  });

  it('drops the vehicles and groups the owner has lost', () => {
    expect(
      intersectReportScope({ vehicleIds: ['v1', 'v9'], groupIds: ['g1', 'g9'] }, ['v1'], ['g1'])
    ).toEqual({
      vehicleIds: ['v1'],
      groupIds: ['g1'],
    });
  });

  it('is empty, not open, when nothing named is still visible', () => {
    expect(intersectReportScope({ vehicleIds: ['v9'] }, ['v1'], [])).toMatchObject({
      restrictedToEmptyScope: true,
    });
    expect(intersectReportScope({ groupIds: ['g9'] }, ['v1'], ['g1'])).toMatchObject({
      restrictedToEmptyScope: true,
    });
  });

  it('is empty for an owner who may see no vehicle at all', () => {
    expect(intersectReportScope({}, [], [])).toMatchObject({ restrictedToEmptyScope: true });
  });
});
