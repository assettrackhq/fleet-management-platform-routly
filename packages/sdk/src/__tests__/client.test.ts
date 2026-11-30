import { describe, expect, it, vi } from 'vitest';
import { createRoutlyClient } from '../client.js';
import { RoutlyApiError, unwrap } from '../errors.js';

/**
 * The client, against a fetch that does not go anywhere.
 *
 * What is worth pinning is the plumbing the generated types cannot check: the
 * credential reaching the header, the path parameters reaching the URL, and an
 * RFC 7807 body becoming an error a caller can read.
 */

function stubFetch(status: number, body: unknown) {
  return vi.fn(async (request: Request) => {
    void request;
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  });
}

const BASE = 'https://fleet.example.com/api';

describe('a request', () => {
  it('carries the API key as a bearer token', async () => {
    const fetch = stubFetch(200, { data: [] });
    const routly = createRoutlyClient({ baseUrl: BASE, apiKey: 'rtly_secret', fetch });

    await routly.GET('/v1/vehicles');

    const sent = fetch.mock.calls[0][0];
    expect(sent.headers.get('authorization')).toBe('Bearer rtly_secret');
    expect(sent.url).toBe(`${BASE}/v1/vehicles`);
  });

  it('asks for the key each time, so a rotating one keeps working', async () => {
    const fetch = stubFetch(200, { data: [] });
    const keys = ['first', 'second'];
    const routly = createRoutlyClient({
      baseUrl: BASE,
      apiKey: () => keys.shift() ?? 'exhausted',
      fetch,
    });

    await routly.GET('/v1/vehicles');
    await routly.GET('/v1/vehicles');

    expect(fetch.mock.calls[0][0].headers.get('authorization')).toBe('Bearer first');
    expect(fetch.mock.calls[1][0].headers.get('authorization')).toBe('Bearer second');
  });

  it('leaves an Authorization header the caller set alone', async () => {
    // Two of them is a 401 nobody can explain.
    const fetch = stubFetch(200, { data: [] });
    const routly = createRoutlyClient({ baseUrl: BASE, apiKey: 'from-options', fetch });

    await routly.GET('/v1/vehicles', { headers: { Authorization: 'Bearer from-caller' } });

    expect(fetch.mock.calls[0][0].headers.get('authorization')).toBe('Bearer from-caller');
  });

  it('sends nothing extra without a key, so a public route stays public', async () => {
    const fetch = stubFetch(200, { password: true, sso: { enabled: false } });
    const routly = createRoutlyClient({ baseUrl: BASE, fetch });

    await routly.GET('/v1/auth/providers');

    expect(fetch.mock.calls[0][0].headers.get('authorization')).toBeNull();
  });

  it('puts a path parameter in the path', async () => {
    const fetch = stubFetch(200, { data: {} });
    const routly = createRoutlyClient({ baseUrl: BASE, fetch });

    await routly.GET('/v1/vehicles/{id}', { params: { path: { id: 'veh-42' } } });

    expect(fetch.mock.calls[0][0].url).toBe(`${BASE}/v1/vehicles/veh-42`);
  });
});

describe('a refusal', () => {
  const PROBLEM = {
    type: 'https://httpstatuses.com/409',
    title: 'Conflict',
    status: 409,
    detail: 'Cannot stop the engine: the vehicle is moving at 62 km/h',
    traceId: 'd41d8cd9',
    errorCode: 'VEHICLE_MOVING',
  };

  it('comes back as a value, not a throw', async () => {
    const fetch = stubFetch(409, PROBLEM);
    const routly = createRoutlyClient({ baseUrl: BASE, fetch });

    const { data, error } = await routly.GET('/v1/vehicles');

    expect(data).toBeUndefined();
    expect(error).toMatchObject({ errorCode: 'VEHICLE_MOVING' });
  });

  it('becomes a readable error through unwrap', async () => {
    const fetch = stubFetch(409, PROBLEM);
    const routly = createRoutlyClient({ baseUrl: BASE, fetch });

    const failure = await routly
      .GET('/v1/vehicles')
      .then(unwrap)
      .catch((e) => e);

    expect(failure).toBeInstanceOf(RoutlyApiError);
    expect(failure.message).toBe('Cannot stop the engine: the vehicle is moving at 62 km/h');
    expect(failure.status).toBe(409);
    expect(failure.errorCode).toBe('VEHICLE_MOVING');
    // The same id the server logged the refusal under.
    expect(failure.traceId).toBe('d41d8cd9');
  });

  it('still says something useful when the body is not a problem document', async () => {
    // An nginx 502 page, say: HTML, or nothing at all.
    const fetch = vi.fn(async () => new Response('<html>502</html>', { status: 502 }));
    const routly = createRoutlyClient({ baseUrl: BASE, fetch });

    const failure = await routly
      .GET('/v1/vehicles')
      .then(unwrap)
      .catch((e) => e);

    expect(failure).toBeInstanceOf(RoutlyApiError);
    expect(failure.status).toBe(502);
    expect(failure.message).toBe('Request failed with status 502');
  });
});
