import { afterEach, describe, expect, it, vi } from 'vitest';

// The real module reads the session from the keychain; none of that is what
// these look at.
vi.mock('@/lib/config', () => ({ API_URL: 'https://api.test' }));
vi.mock('@/lib/auth', () => ({
  getSessionCookie: vi.fn(async () => 'session=mobile'),
  authClient: { $store: { atoms: { session: { get: () => ({ refetch: vi.fn() }) } } } },
}));

const { drivingApi } = await import('./driving');

let sent: Request[] = [];

function captureFetch(body: unknown = {}) {
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request, init?: RequestInit) => {
      sent.push(new Request(input, init));
      return Response.json(body);
    })
  );
}

afterEach(() => vi.unstubAllGlobals());

/**
 * The driving endpoints read the id filters as one comma-joined value. Sent
 * as a repeated key they are ignored, and an ignored filter fills the screen
 * with the whole fleet's figures under one driver's name.
 */
describe('the driving summary', () => {
  it('comma-joins the list filters and sends the grouping', async () => {
    captureFetch();
    await drivingApi.getSummary({
      from: '2026-09-01T00:00:00.000Z',
      to: '2026-10-01T00:00:00.000Z',
      by: 'driver',
      vehicleIds: ['v1', 'v2'],
      driverIds: ['d1'],
      criteria: ['speeding', 'harsh-braking'],
    });

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/analytics/driving/summary');
    expect(url.searchParams.get('by')).toBe('driver');
    expect(url.searchParams.get('vehicleIds')).toBe('v1,v2');
    expect(url.searchParams.get('driverIds')).toBe('d1');
    expect(url.searchParams.get('criteria')).toBe('speeding,harsh-braking');
  });

  it('leaves absent filters off rather than sending empties', async () => {
    captureFetch();
    await drivingApi.getSummary({ from: 'a', to: 'b' });

    const url = new URL(sent[0].url);
    expect(url.searchParams.has('vehicleIds')).toBe(false);
    expect(url.searchParams.has('driverIds')).toBe(false);
    expect(url.searchParams.has('criteria')).toBe(false);
    expect(url.searchParams.has('by')).toBe(false);
  });
});

describe('the violations feed', () => {
  it('paginates and filters in one query string', async () => {
    captureFetch();
    await drivingApi.getViolations({
      from: 'a',
      to: 'b',
      severity: ['HIGH', 'MEDIUM'],
      minValue: 10,
      limit: 25,
      cursor: 'abc',
    });

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/analytics/driving/violations');
    expect(url.searchParams.get('severity')).toBe('HIGH,MEDIUM');
    expect(url.searchParams.get('minValue')).toBe('10');
    expect(url.searchParams.get('limit')).toBe('25');
    expect(url.searchParams.get('cursor')).toBe('abc');
  });
});
