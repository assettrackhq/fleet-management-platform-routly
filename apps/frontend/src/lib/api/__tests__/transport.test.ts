import { afterEach, describe, expect, it, vi } from 'vitest';

// A browser resolves `/api/...` against the page; Node's Request refuses a
// relative URL. openapi-fetch keeps the Request it found when the client was
// created, so this has to be in place before the client module loads.
vi.hoisted(() => {
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(
        typeof input === 'string' && input.startsWith('/')
          ? new URL(input, 'http://localhost')
          : input,
        init
      );
    }
  } as typeof Request;
});

import { request, requestEmpty, sdk, setTokenGetter, setUnauthorizedHandler } from '../client';
import { createCrudApi } from '../createCrudApi';

/**
 * What actually leaves the browser.
 *
 * MSW answers by path and reads bodies whatever their content type, so a
 * request that lost its `Content-Type` or its `/api` base still passed every
 * mocked test while the real backend answered 415 or the SPA answered
 * index.html. These look at the `Request` itself.
 */

let sent: Request[] = [];

function captureFetch(reply: () => Response = () => Response.json({ ok: true })) {
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(new Request(input, init));
      return reply();
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a JSON write through the SDK', () => {
  it('keeps its content type and its body alongside the bearer token', async () => {
    captureFetch();
    setTokenGetter(async () => 'token-1');

    await sdk.POST('/v1/admin/api-keys', { body: { name: 'Key', role: 'USER' } as never });

    const [request] = sent;
    expect(request.headers.get('content-type')).toBe('application/json');
    expect(request.headers.get('authorization')).toBe('Bearer token-1');
    expect(await request.json()).toEqual({ name: 'Key', role: 'USER' });
    expect(new URL(request.url).pathname).toBe('/api/v1/admin/api-keys');
  });

  it('can still be cancelled by the caller', async () => {
    captureFetch();
    const controller = new AbortController();
    await sdk.GET('/v1/vehicles', { signal: controller.signal });

    controller.abort();
    expect(sent[0].signal.aborted).toBe(true);
  });
});

describe('a 401', () => {
  it('reaches whoever holds the session', async () => {
    captureFetch(() => Response.json({ title: 'Unauthorized' }, { status: 401 }));
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(request(sdk.GET('/v1/vehicles'))).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    setUnauthorizedHandler(null);
    await expect(request(sdk.GET('/v1/vehicles'))).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('is the only status that does', async () => {
    captureFetch(() => Response.json({ title: 'Forbidden' }, { status: 403 }));
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(request(sdk.GET('/v1/vehicles'))).rejects.toThrow();
    expect(onUnauthorized).not.toHaveBeenCalled();
    setUnauthorizedHandler(null);
  });
});

describe('the CRUD helper', () => {
  it('goes to the API, not to the page', async () => {
    captureFetch(() => Response.json({ data: [], pagination: {} }));
    const api = createCrudApi<
      unknown,
      { page?: number },
      unknown,
      unknown,
      unknown,
      unknown,
      unknown
    >({ basePath: '/v1/drivers' });

    await api.list({ page: 2 });

    const url = new URL(sent[0].url);
    expect(`${url.pathname}${url.search}`).toBe('/api/v1/drivers?page=2');
  });
});

describe('an empty answer', () => {
  it('is a failure when the status says so', async () => {
    captureFetch(() => new Response(null, { status: 502 }));
    await expect(
      requestEmpty(sdk.DELETE('/v1/admin/api-keys/{id}', { params: { path: { id: 'k' } } }))
    ).rejects.toThrow();
  });

  it('lets a delete answer nothing on purpose', async () => {
    captureFetch(() => new Response(null, { status: 204 }));
    const api = createCrudApi<unknown, unknown, unknown, unknown, Record<string, unknown>>({
      basePath: '/v1/vehicles',
    });

    await expect(api.remove('v-1')).resolves.toBeUndefined();
  });
});

/**
 * A 2xx with no JSON body.
 *
 * In the demo that is the SPA shell (index.html, 200) served for a request
 * that walked past the mocks. It used to resolve `undefined` here and surface
 * two layers up as "[queryKey] data is undefined" — the query key of whatever
 * happened to ask, which says nothing about the missed route. The route is
 * named instead.
 */
describe('a 2xx with no JSON body', () => {
  function crud() {
    return createCrudApi<unknown, unknown, unknown, unknown, Record<string, unknown>>({
      basePath: '/v1/vehicles',
    });
  }

  it('names the route instead of resolving undefined', async () => {
    captureFetch(
      () =>
        new Response('<html><body>index</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })
    );

    await expect(crud().list({})).rejects.toThrow(
      'Expected a JSON body from GET /v1/vehicles but got status 200 with content-type text/html'
    );
  });

  it('does the same for an empty 200', async () => {
    captureFetch(() => new Response(null, { status: 200 }));

    await expect(crud().list({})).rejects.toThrow(
      'Expected a JSON body from GET /v1/vehicles but got status 200 with content-type none'
    );
  });
});
