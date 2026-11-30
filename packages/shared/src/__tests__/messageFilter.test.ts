import { describe, expect, it } from 'vitest';
import { matchesMessageFilter, parseMessageFilters } from '../messageFilter.js';

describe('parseMessageFilters', () => {
  it('reads channels and dotted raw parameters, negatives and decimals', () => {
    expect(parseMessageFilters('speed:gt:80, can.engine.rpm:gte:1500,io.temp:lt:-2.5')).toEqual({
      ok: true,
      filters: [
        { key: 'speed', op: 'gt', value: 80 },
        { key: 'can.engine.rpm', op: 'gte', value: 1500 },
        { key: 'io.temp', op: 'lt', value: -2.5 },
      ],
    });
  });

  it.each(['speed:above:80', 'speed:gt:', 'speed:gt:fast', 'speed:gt:1:2', ':gt:1', 'sp eed:gt:1'])(
    'refuses %s',
    (text) => {
      expect(parseMessageFilters(text).ok).toBe(false);
    }
  );

  it('refuses more than five conditions', () => {
    expect(parseMessageFilters('a:gt:1,b:gt:1,c:gt:1,d:gt:1,e:gt:1,f:gt:1').ok).toBe(false);
  });
});

describe('matchesMessageFilter', () => {
  it('compares the reading on the left', () => {
    expect(matchesMessageFilter(81, { key: 'speed', op: 'gt', value: 80 })).toBe(true);
    expect(matchesMessageFilter(80, { key: 'speed', op: 'gt', value: 80 })).toBe(false);
    expect(matchesMessageFilter(80, { key: 'speed', op: 'lte', value: 80 })).toBe(true);
    expect(matchesMessageFilter(1, { key: 'din1', op: 'eq', value: 1 })).toBe(true);
  });
});
