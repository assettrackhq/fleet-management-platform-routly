import { afterEach, expect, it, vi } from 'vitest';
import { createRoutlyClient } from '../client.js';

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

it('allows requests without a deadline while retaining caller cancellation', async () => {
  vi.useFakeTimers();
  const client = createRoutlyClient({
    baseUrl: 'https://fleet.example.com/api',
    timeoutMs: false,
    fetch: (request) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(Response.json({ data: [] })), 31_000);
        request.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(request.signal.reason);
          },
          { once: true }
        );
      }),
  });
  const pending = client.requestData(client.GET('/v1/vehicles'));
  await vi.advanceTimersByTimeAsync(31_000);
  await expect(pending).resolves.toEqual({ data: [] });

  const controller = new AbortController();
  const cancelled = expect(
    client.GET('/v1/vehicles', { signal: controller.signal })
  ).rejects.toThrow('navigation cancelled');
  await vi.advanceTimersByTimeAsync(0);
  controller.abort(new Error('navigation cancelled'));
  await cancelled;
});
