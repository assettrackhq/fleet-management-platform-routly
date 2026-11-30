import { describe, expect, it, vi } from 'vitest';

/**
 * The query cache's memory of itself.
 *
 * `queryPersister.ts` keeps the last answers the server gave — a file on
 * device, `localStorage` on web — so a phone that opens in a dead spot sees
 * the fleet as it was. The backends are platform code this runner cannot load;
 * what is asserted here is the layer that decides between a document and
 * nothing: encoding never throws, and anything half-written, outdated or
 * absent restores as nothing so the network fills it in.
 */

vi.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

const { decodeClient, encodeClient } = await import('./queryPersister');

describe('decodeClient', () => {
  it('restores what was encoded', () => {
    const client = { timestamp: 1, clientState: { queries: [], mutations: [] } };
    expect(decodeClient(encodeClient(client as never))).toEqual(client);
  });

  it('restores nothing for nothing, garbage and half a document', () => {
    expect(decodeClient(null)).toBeUndefined();
    expect(decodeClient(undefined)).toBeUndefined();
    expect(decodeClient('')).toBeUndefined();
    expect(decodeClient('{broken')).toBeUndefined();
    expect(decodeClient('{"timestamp":')).toBeUndefined();
  });
});
