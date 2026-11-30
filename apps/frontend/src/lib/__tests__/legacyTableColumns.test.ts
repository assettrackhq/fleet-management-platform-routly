// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { legacyTableColumns } from '../legacyTableColumns';

const KEY = 'routly:violations-columns';

/**
 * The violation log's column choice moved from this browser to the user's
 * preferences; until the first save there, the old choice still reads back.
 */
describe('legacyTableColumns', () => {
  afterEach(() => localStorage.removeItem(KEY));

  it('reads the old violation log choice as visible keys, in column order', () => {
    localStorage.setItem(KEY, JSON.stringify({ cost: false, toAddr: true, weight: false }));
    expect(legacyTableColumns('violations')).toEqual([
      'begin',
      'end',
      'vehicle',
      'driver',
      'criterion',
      'duration',
      'magnitude',
      'distance',
      'toAddr',
    ]);
  });

  it('has nothing for a table that never stored one, or a broken entry', () => {
    expect(legacyTableColumns('violations')).toBeUndefined();
    expect(legacyTableColumns('trips')).toBeUndefined();
    localStorage.setItem(KEY, '{not json');
    expect(legacyTableColumns('violations')).toBeUndefined();
  });
});
