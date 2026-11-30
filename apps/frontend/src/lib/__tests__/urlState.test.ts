import { describe, expect, it } from 'vitest';
import { formatList, parseList, pruneDefaults, searchSchema, urlField } from '../urlState';

/**
 * A link is the product's only way of saying "look at this". These are the four
 * places that promise can break: a URL that carries the schema instead of the
 * question, a list that round-trips into something else, a pasted link that
 * throws a route error, and a flag that a truthiness check turns on when it
 * says `false`.
 */

describe('pruneDefaults', () => {
  const defaults = { status: 'all', page: 1, search: '' };

  it('keeps out of the URL everything nobody chose', () => {
    expect(pruneDefaults({ status: 'all', page: 1, search: '' }, defaults)).toEqual({});
  });

  it('carries only what differs', () => {
    expect(pruneDefaults({ status: 'moving', page: 1, search: 'WZ' }, defaults)).toEqual({
      status: 'moving',
      search: 'WZ',
    });
  });

  it('treats an emptied field as unset rather than as an empty search', () => {
    // Otherwise clearing the box leaves `?search=` behind, which is a filter
    // for nothing and looks like one for something.
    expect(pruneDefaults({ search: '' }, defaults)).toEqual({});
  });

  it('keeps a falsy value that is not the default', () => {
    expect(pruneDefaults({ suddenOnly: false }, { suddenOnly: true })).toEqual({
      suddenOnly: false,
    });
  });
});

describe('list round trip', () => {
  it('reads a comma-joined list back as it was written', () => {
    expect(parseList(formatList(['BUSINESS', 'PERSONAL']))).toEqual(['BUSINESS', 'PERSONAL']);
  });

  it('drops an empty list so pruneDefaults can drop the key', () => {
    expect(formatList([])).toBeUndefined();
    expect(formatList(undefined)).toBeUndefined();
  });

  it('survives the spacing and trailing commas a hand-edited link carries', () => {
    expect(parseList('a, b,,c,')).toEqual(['a', 'b', 'c']);
    expect(parseList(undefined)).toEqual([]);
    expect(parseList('')).toEqual([]);
  });
});

describe('urlField.flag', () => {
  const parse = searchSchema({ suddenOnly: urlField.flag() });

  it('reads both words', () => {
    expect(parse({ suddenOnly: 'true' }).suddenOnly).toBe(true);
    // The whole reason this is not `z.coerce.boolean()`: Boolean('false') is
    // true, so a shared link saying the filter is off would turn it on.
    expect(parse({ suddenOnly: 'false' }).suddenOnly).toBe(false);
  });

  it('treats anything else as unset', () => {
    expect(parse({ suddenOnly: 'yes' }).suddenOnly).toBeUndefined();
    expect(parse({}).suddenOnly).toBeUndefined();
  });
});

describe('a link that has been edited or truncated', () => {
  const parse = searchSchema({
    status: urlField.oneOf(['NEW', 'ACKNOWLEDGED'] as const),
    page: urlField.page(),
    from: urlField.date(),
  });

  it('degrades to the default instead of throwing at the reader', () => {
    expect(parse({ status: 'DELETED', page: 'x', from: '14/08/2026' })).toEqual({
      status: undefined,
      page: undefined,
      from: undefined,
    });
  });

  it('still reads a good one', () => {
    expect(parse({ status: 'NEW', page: '3', from: '2026-08-14' })).toEqual({
      status: 'NEW',
      page: 3,
      from: '2026-08-14',
    });
  });

  it('refuses a page number that cannot be one', () => {
    expect(parse({ page: '0' }).page).toBeUndefined();
    expect(parse({ page: '-2' }).page).toBeUndefined();
  });
});

describe('a renamed value', () => {
  const parse = searchSchema({
    view: urlField.renamed(['map', 'units', 'drivers'] as const, {
      overview: 'units',
      byDriver: 'drivers',
    }),
  });

  it('reads old links onto their replacements', () => {
    expect(parse({ view: 'overview' }).view).toBe('units');
    expect(parse({ view: 'byDriver' }).view).toBe('drivers');
    expect(parse({ view: 'map' }).view).toBe('map');
  });

  it('still degrades the unknown to the default', () => {
    expect(parse({ view: 'everything' }).view).toBeUndefined();
    expect(parse({}).view).toBeUndefined();
  });
});
