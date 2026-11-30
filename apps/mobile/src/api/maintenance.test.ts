import { afterEach, describe, expect, it, vi } from 'vitest';

// The module reaches for native file and sharing modules at import time; the
// JSON calls under test do not touch either.
vi.mock('expo-file-system', () => ({ File: class {}, Paths: { cache: '' } }));
vi.mock('expo-sharing', () => ({
  isAvailableAsync: async () => false,
  shareAsync: async () => {},
}));

// The real module reads the session from the keychain; none of that is what
// these look at.
vi.mock('@/lib/config', () => ({ API_URL: 'https://api.test' }));
vi.mock('@/lib/auth', () => ({
  getSessionCookie: vi.fn(async () => 'session=mobile'),
  authClient: { $store: { atoms: { session: { get: () => ({ refetch: vi.fn() }) } } } },
}));

const { maintenanceApi } = await import('./maintenance');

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
 * The plan filters go as one comma-joined value, the way the driving
 * endpoints read their id lists. Sent as a repeated key they would be
 * ignored, and an ignored filter fills the screen with the whole fleet's
 * plans under one vehicle's name.
 */
describe('the maintenance plans', () => {
  it('comma-joins the status filter and keeps the vehicle', async () => {
    captureFetch({ data: [] });
    await maintenanceApi.getPlans({ vehicleId: 'v1', status: ['OVERDUE', 'DUE_SOON'] });

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/maintenance/plans');
    expect(url.searchParams.get('vehicleId')).toBe('v1');
    expect(url.searchParams.get('status')).toBe('OVERDUE,DUE_SOON');
  });

  it('leaves absent filters off rather than sending empties', async () => {
    captureFetch({ data: [] });
    await maintenanceApi.getPlans({});

    const url = new URL(sent[0].url);
    expect(url.searchParams.has('vehicleId')).toBe(false);
    expect(url.searchParams.has('status')).toBe(false);
  });
});

describe('the records journal', () => {
  it('passes the limit, the cursor and the plan filter through', async () => {
    captureFetch({ data: [], nextCursor: null });
    await maintenanceApi.getRecords({ vehicleId: 'v1', planId: 'p1', limit: 20, cursor: 'abc' });

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/maintenance/records');
    expect(url.searchParams.get('vehicleId')).toBe('v1');
    expect(url.searchParams.get('planId')).toBe('p1');
    expect(url.searchParams.get('limit')).toBe('20');
    expect(url.searchParams.get('cursor')).toBe('abc');
  });

  it('logs a record as JSON against the collection', async () => {
    captureFetch({ id: 'r1' });
    await maintenanceApi.logRecord({
      vehicleId: 'v1',
      name: 'Oil change',
      performedAt: new Date('2026-10-01T10:00:00.000Z').toISOString(),
    });

    expect(sent[0].method).toBe('POST');
    expect(new URL(sent[0].url).pathname).toBe('/v1/maintenance/records');
    expect(sent[0].headers.get('content-type')).toBe('application/json');
  });

  it('patches and deletes against the row', async () => {
    captureFetch({});
    await maintenanceApi.updateRecord('r1', { notes: 'done' });
    expect(sent[0].method).toBe('PATCH');
    expect(new URL(sent[0].url).pathname).toBe('/v1/maintenance/records/r1');

    captureFetch(undefined);
    await maintenanceApi.deleteRecord('r1');
    expect(sent.at(-1)?.method).toBe('DELETE');
  });
});

describe('the attachment upload', () => {
  it('sends multipart without a JSON content type', async () => {
    captureFetch({ data: [] });
    await maintenanceApi.uploadAttachment('r1', {
      uri: 'file:///photo.jpg',
      name: 'photo.jpg',
      mimeType: 'image/jpeg',
    });

    const request = sent[0];
    expect(request.method).toBe('POST');
    expect(new URL(sent[0].url).pathname).toBe('/v1/maintenance/records/r1/attachments');
    // The native file must reach the server as multipart with a boundary.
    expect(request.headers.get('content-type')).toContain('multipart/form-data; boundary=');
    expect(await request.text()).toContain('name="file"');
  });
});

/**
 * The spend endpoint reads a window, not a page: `from` and `to` are
 * required and the vehicle filter is a single id, not a list.
 */
describe('the cost summary', () => {
  it('passes the window and the vehicle through', async () => {
    captureFetch({ rows: [], filters: {} });
    await maintenanceApi.getCosts({
      from: '2026-10-01T00:00:00.000Z',
      to: '2026-10-06T00:00:00.000Z',
      vehicleId: 'v1',
    });

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/maintenance/costs');
    expect(url.searchParams.get('from')).toBe('2026-10-01T00:00:00.000Z');
    expect(url.searchParams.get('to')).toBe('2026-10-06T00:00:00.000Z');
    expect(url.searchParams.get('vehicleId')).toBe('v1');
  });

  it('leaves the vehicle off for the fleet-wide call', async () => {
    captureFetch({ rows: [], filters: {} });
    await maintenanceApi.getCosts({
      from: '2026-10-01T00:00:00.000Z',
      to: '2026-10-06T00:00:00.000Z',
    });

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/maintenance/costs');
    expect(url.searchParams.has('vehicleId')).toBe(false);
  });
});

/**
 * A dropped connection rejects rather than answering with a status. The
 * download has to come back with a result anyway, or the row it was started
 * from keeps its spinner for good.
 */
describe('an attachment download', () => {
  const attachment = {
    id: 'a1',
    fileName: 'receipt.jpg',
    mimeType: 'image/jpeg',
  } as Parameters<typeof maintenanceApi.downloadAttachment>[1];

  it('settles as a failure when the network drops', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Network request failed');
      })
    );
    await expect(maintenanceApi.downloadAttachment('r1', attachment)).resolves.toEqual({
      ok: false,
      reason: 'Network request failed',
    });
  });

  it('settles as a failure when the body is cut off', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        arrayBuffer: async () => {
          throw new TypeError('Body stream interrupted');
        },
      }))
    );
    const result = await maintenanceApi.downloadAttachment('r1', attachment);
    expect(result.ok).toBe(false);
  });
});
