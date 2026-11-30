import { afterEach, describe, expect, it, vi } from 'vitest';

// The real module reads the session from the keychain; none of that is what
// these look at.
const sessionRefetch = vi.hoisted(() => vi.fn(async () => {}));

vi.mock('@/lib/config', () => ({ API_URL: 'https://api.test' }));
vi.mock('@/lib/auth', () => ({
  getSessionCookie: vi.fn(async () => 'session=mobile'),
  authClient: { $store: { atoms: { session: { get: () => ({ refetch: sessionRefetch }) } } } },
}));

const { sdk } = await import('./client');
const { geofencesApi } = await import('./geofences');

let sent: Request[] = [];

function captureFetch() {
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request, init?: RequestInit) => {
      sent.push(new Request(input, init));
      return Response.json({ visits: [] });
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/**
 * Fastify refuses a request that declares a JSON body and sends none (400
 * FST_ERR_CTP_EMPTY_JSON_BODY), which is what marking a notification read did.
 */
describe('the content type', () => {
  it('is not claimed for a request without a body', async () => {
    captureFetch();
    await sdk.requestData(
      sdk.PATCH('/v1/notifications/{id}/read', { params: { path: { id: 'n1' } } })
    );
    expect(new Headers(sent[0].headers).has('content-type')).toBe(false);
    expect(await sent[0].clone().text()).toBe('');
  });

  it('is JSON when there is one', async () => {
    captureFetch();
    await sdk.requestData(
      sdk.POST('/v1/maintenance/records', {
        body: { vehicleId: 'v1', name: 'Oil change', performedAt: '2026-10-01T10:00:00.000Z' },
      })
    );
    expect(new Headers(sent[0].headers).get('content-type')).toBe('application/json');
    expect(await sent[0].clone().text()).toBe(
      '{"vehicleId":"v1","name":"Oil change","performedAt":"2026-10-01T10:00:00.000Z"}'
    );
  });
});

describe('zone visits', () => {
  it('asks for the window the route requires', async () => {
    captureFetch();
    await geofencesApi.getVisits('g1');

    const url = new URL(sent[0].url);
    expect(url.pathname).toBe('/v1/geofences/g1/visits');
    const from = Date.parse(url.searchParams.get('from') ?? '');
    const to = Date.parse(url.searchParams.get('to') ?? '');
    expect(to - from).toBe(7 * 24 * 60 * 60 * 1000);
    expect(url.searchParams.get('limit')).toBe('200');
  });
});

it('sends the session cookie and revalidates Better Auth on a 401', async () => {
  const requests: Request[] = [];
  vi.stubGlobal('fetch', async (input: Request, init?: RequestInit) => {
    requests.push(new Request(input, init));
    return Response.json({ detail: 'Session expired' }, { status: 401 });
  });
  await expect(sdk.requestData(sdk.GET('/v1/users/me'))).rejects.toThrow('Session expired');
  expect(requests[0].headers.get('cookie')).toBe('session=mobile');
  expect(requests[0].headers.has('authorization')).toBe(false);
  expect(sessionRefetch).toHaveBeenCalledExactlyOnceWith({ query: { disableCookieCache: true } });
});
