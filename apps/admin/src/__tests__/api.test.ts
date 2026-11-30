import { RoutlyApiError } from '@routly/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { request, requestEmpty } from '@/lib/api/client';
import { authFetch, slowFetch, toApiError } from '@/lib/api/transport';

/**
 * The console reads errors out of an RFC 7807 body.
 *
 * It did not: it read `message` and `error`, and the backend's error handler
 * emits neither, so every refusal reached the operator as "Request failed with
 * status 409". These are the shapes the backend actually sends — one from the
 * error handler, one from the two routes that answer with a body of their own.
 */
describe('toApiError', () => {
  const response = (status: number) => new Response(null, { status });

  it('takes the detail from an RFC 7807 body, not the status', () => {
    const error = toApiError(
      {
        title: 'Client Error',
        status: 409,
        detail: 'A vehicle already claims this device',
        errorCode: 'CONFLICT',
        traceId: 'req-17',
      },
      response(409)
    );

    expect(error).toBeInstanceOf(RoutlyApiError);
    expect(error.message).toBe('A vehicle already claims this device');
    expect(error.status).toBe(409);
    expect(error.errorCode).toBe('CONFLICT');
    expect(error.traceId).toBe('req-17');
  });

  it('falls back to the title when there is no detail', () => {
    const error = toApiError({ title: 'Internal Server Error', status: 500 }, response(500));
    expect(error.message).toBe('Internal Server Error');
  });

  it('reads the bare {error, detail} two routes answer with', () => {
    // `/v1/admin/retention/prune` when RETENTION_ENABLED is unset. It replies
    // directly instead of throwing, so the body never meets the error handler.
    const error = toApiError(
      {
        error: 'Pruning is off',
        detail: 'Set RETENTION_ENABLED=true on the server to allow it.',
      },
      response(409)
    );
    expect(error.message).toBe('Set RETENTION_ENABLED=true on the server to allow it.');
  });

  it('says the status when the body says nothing usable', () => {
    // A proxy that answers 401 with an empty body.
    const error = toApiError(undefined, response(401));
    expect(error.message).toBe('Request failed with status 401');
  });

  it("keeps a proxy's plain-text page, which openapi-fetch hands over as a string", () => {
    const error = toApiError('  upstream timed out  ', response(504));
    expect(error.message).toBe('upstream timed out');
    expect(error.status).toBe(504);
  });
});

describe('request', () => {
  const ok = (data: unknown) =>
    request(
      Promise.resolve({ data, error: undefined, response: new Response(null, { status: 200 }) })
    );

  it('unwraps the data', async () => {
    await expect(ok({ deleted: 3 })).resolves.toEqual({ deleted: 3 });
  });

  it('throws the backend sentence when the call failed', async () => {
    const pending = Promise.resolve({
      data: undefined,
      error: { title: 'Conflict', detail: 'Already claimed' },
      response: new Response(null, { status: 409 }),
    });
    await expect(request(pending)).rejects.toThrow('Already claimed');
  });

  it('throws when a 200 arrived with no body to read', async () => {
    const pending = Promise.resolve({
      data: undefined,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    await expect(request(pending)).rejects.toThrow(
      'Expected a JSON body from the response but got status 200 with content-type none'
    );
  });
});

describe('requestEmpty', () => {
  it('resolves a 204 with nothing to read', async () => {
    const pending = Promise.resolve({
      error: undefined,
      response: new Response(null, { status: 204 }),
    });
    await expect(requestEmpty(pending)).resolves.toBeUndefined();
  });

  it('throws when the proxy answered empty and refused', async () => {
    const pending = Promise.resolve({
      error: undefined,
      response: new Response(null, { status: 401 }),
    });
    await expect(requestEmpty(pending)).rejects.toThrow('Request failed with status 401');
  });
});

/**
 * Fastify refuses a request that declares a JSON body and sends none, so the
 * header has to follow the body. Syncing a partner's pool, testing its token
 * and deallocating a device are all bodyless POSTs, and every one of them came
 * back 400 "Body cannot be empty" while this header was unconditional.
 */
describe('authFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function sentInit(): RequestInit {
    const mock = fetch as unknown as { mock: { calls: [RequestInfo | URL, RequestInit][] } };
    return mock.mock.calls[0][1];
  }

  function stubFetch() {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    );
  }

  it('sends the session cookie first-party', async () => {
    stubFetch();
    await authFetch(
      new Request('http://localhost/api/v1/admin/partners/abc/sync', { method: 'POST' })
    );
    expect(sentInit().credentials).toBe('include');
  });

  it('does not declare a body it does not send', async () => {
    stubFetch();
    await authFetch(
      new Request('http://localhost/api/v1/admin/partners/abc/sync', { method: 'POST' })
    );
    expect(new Headers(sentInit().headers).get('Content-Type')).toBeNull();
  });

  it('declares JSON when there is a body', async () => {
    stubFetch();
    await authFetch('http://localhost/api/v1/admin/partners', {
      method: 'POST',
      body: JSON.stringify({ name: 'A' }),
    });
    expect(new Headers(sentInit().headers).get('Content-Type')).toBe('application/json');
  });

  it('gives the long-running admin calls minutes, not the default 30s', async () => {
    stubFetch();
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const sync = () =>
      new Request('http://localhost/api/v1/admin/retention/prune', { method: 'POST' });

    await authFetch(sync());
    await slowFetch(sync());

    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([30_000, 300_000]);
    timeout.mockRestore();
  });
});
