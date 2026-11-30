import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoutlyClient } from '../client.js';

const baseUrl = 'https://fleet.example.com/api';

afterEach(() => vi.useRealTimers());

describe('client transport options', () => {
  it('awaits a session token and preserves caller authorization and JSON headers', async () => {
    const sent: Request[] = [];
    const client = createRoutlyClient({
      baseUrl,
      getToken: async () => 'session-token',
      fetch: async (request) => {
        sent.push(request);
        return Response.json({});
      },
    });
    await client.POST('/v1/admin/api-keys', { body: { name: 'Key', role: 'USER' } as never });
    await client.GET('/v1/vehicles', { headers: { authorization: 'Bearer caller' } });
    expect(sent[0].headers.get('authorization')).toBe('Bearer session-token');
    expect(sent[0].headers.get('content-type')).toBe('application/json');
    expect(await sent[0].json()).toEqual({ name: 'Key', role: 'USER' });
    expect(sent[1].headers.get('authorization')).toBe('Bearer caller');
  });

  // The fetch substitute models a network request that stays pending until cancellation.
  function pendingFetch(request: Request): Promise<Response> {
    return new Promise((_, reject) => {
      if (request.signal.aborted) reject(request.signal.reason);
      else
        request.signal.addEventListener('abort', () => reject(request.signal.reason), {
          once: true,
        });
    });
  }

  it('aborts a pending request at the configured timeout without native timeout/any', async () => {
    vi.useFakeTimers();
    const timeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');
    const combine = Object.getOwnPropertyDescriptor(AbortSignal, 'any');
    // Feature detection must also work in React Native runtimes without these APIs.
    Object.defineProperty(AbortSignal, 'timeout', { configurable: true, value: undefined });
    Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    try {
      const client = createRoutlyClient({ baseUrl, timeoutMs: 25, fetch: pendingFetch });
      const failure = expect(client.GET('/v1/vehicles')).rejects.toMatchObject({
        name: 'TimeoutError',
      });
      await vi.advanceTimersByTimeAsync(25);
      await failure;
    } finally {
      if (timeout) Object.defineProperty(AbortSignal, 'timeout', timeout);
      if (combine) Object.defineProperty(AbortSignal, 'any', combine);
    }
  });

  it.each([false, true])(
    'honors an external signal (already aborted: %s)',
    async (alreadyAborted) => {
      const controller = new AbortController();
      const reason = new Error('navigation cancelled');
      if (alreadyAborted) controller.abort(reason);
      let started: () => void = () => {};
      const ready = new Promise<void>((resolve) => {
        started = resolve;
      });
      const client = createRoutlyClient({
        baseUrl,
        fetch: (request) => {
          started();
          return pendingFetch(request);
        },
      });
      const failure = expect(
        client.GET('/v1/vehicles', { signal: controller.signal })
      ).rejects.toBe(reason);
      await ready;
      controller.abort(reason);
      await failure;
    }
  );

  it('notifies once while a request is slow and clears the notification when it completes', async () => {
    vi.useFakeTimers();
    const onSlowRequest = vi.fn();
    let finish: (response: Response) => void = () => {};
    const client = createRoutlyClient({
      baseUrl,
      onSlowRequest,
      slowRequestThresholdMs: 20,
      fetch: vi
        .fn<(request: Request) => Promise<Response>>()
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              finish = resolve;
            })
        )
        .mockImplementation(async () => Response.json({})),
    });
    const pending = client.GET('/v1/vehicles');
    await vi.advanceTimersByTimeAsync(19);
    expect(onSlowRequest).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onSlowRequest).toHaveBeenCalledExactlyOnceWith(`${baseUrl}/v1/vehicles`);
    finish(Response.json({}));
    await pending;
    await client.GET('/v1/vehicles');
    await vi.advanceTimersByTimeAsync(100);
    expect(onSlowRequest).toHaveBeenCalledTimes(1);
  });

  it('preserves cookie mode, health auth exclusion and a handled token failure', async () => {
    const getToken = vi.fn().mockRejectedValue(new Error('session unavailable'));
    const onTokenError = vi.fn();
    const sent: Request[] = [];
    const client = createRoutlyClient({
      baseUrl,
      getToken,
      onTokenError,
      credentials: 'include',
      shouldAuthenticate: (url) => !url.includes('/health'),
      fetch: async (request) => {
        sent.push(request);
        return Response.json({});
      },
    });
    await client.authFetch(`${baseUrl}/health`);
    expect(getToken).not.toHaveBeenCalled();
    await client.GET('/v1/vehicles');
    expect(onTokenError).toHaveBeenCalledOnce();
    expect(sent[1].credentials).toBe('include');
    expect(sent[1].headers.has('authorization')).toBe(false);
  });
});

describe('client response mapping', () => {
  it('throws an Error with problem detail, status and trace metadata', async () => {
    const onUnauthorized = vi.fn();
    const client = createRoutlyClient({
      baseUrl,
      onUnauthorized,
      fetch: async () =>
        Response.json(
          { detail: 'Session expired', status: 401, traceId: 'req-17' },
          {
            status: 401,
            headers: { 'content-type': 'application/problem+json' },
          }
        ),
    });
    const failure: unknown = await client
      .requestData(client.GET('/v1/vehicles'))
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).toMatchObject({ message: 'Session expired', status: 401, traceId: 'req-17' });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it.each([
    ['text', 'upstream timed out'],
    ['status', 'Request failed with status 504'],
  ] as const)('maps non-JSON errors in %s mode', async (errorBody, message) => {
    const client = createRoutlyClient({
      baseUrl,
      errorBody,
      fetch: async () => new Response('  upstream timed out  ', { status: 504 }),
    });
    await expect(client.requestData(client.GET('/v1/vehicles'))).rejects.toMatchObject({
      message,
      status: 504,
    });
  });
});
