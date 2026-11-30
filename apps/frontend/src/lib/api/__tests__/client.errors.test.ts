import { RoutlyApiError } from '@routly/sdk';
import { describe, expect, it } from 'vitest';
import { request, toApiError } from '../client';

/**
 * The backend writes a sentence; the screen has to show it.
 *
 * Every refusal in this product is an RFC 7807 body, and for a long time all
 * of them arrived as "Request failed with status code 409" because that is
 * what the transport puts in `message` and what every call site reads. These
 * pin the unwrapping so it cannot quietly go back.
 */

function fail(status: number, data: unknown): never {
  throw toApiError(data, new Response(null, { status }));
}

function failAsync<T>(status: number, data: unknown, payload?: T): Promise<T> {
  return request(
    Promise.resolve({ data: payload, error: data, response: new Response(null, { status }) })
  );
}

describe('an error the backend explained', () => {
  it('arrives as the detail, not as the status code', () => {
    expect(() =>
      fail(409, {
        title: 'Command not sent',
        detail: 'The vehicle is moving at 62 km/h. Stopping the engine is refused above 5 km/h',
        status: 409,
      })
    ).toThrow('moving at 62 km/h');
  });

  it('falls back to the title when there is no detail', () => {
    expect(() => fail(400, { title: 'Validation failed', status: 400 })).toThrow(
      'Validation failed'
    );
  });

  it('keeps the status, so anything branching on it still can', () => {
    try {
      fail(404, { detail: 'Vehicle not found' });
    } catch (error) {
      expect(error).toBeInstanceOf(RoutlyApiError);
      expect((error as RoutlyApiError).status).toBe(404);
      expect((error as Error).message).toBe('Vehicle not found');
      return;
    }
    throw new Error('unreachable');
  });

  it('surfaces through request() with the backend sentence', async () => {
    await expect(
      failAsync(409, {
        title: 'Command not sent',
        detail: 'The vehicle is moving at 62 km/h',
        status: 409,
      })
    ).rejects.toThrow('moving at 62 km/h');
  });

  it('names the route when a 2xx arrives with no JSON body', async () => {
    // The demo serving index.html for a request that walked past the mocks:
    // resolving `undefined` here surfaces two layers up as
    // "[queryKey] data is undefined", which names the asker, not the miss.
    const pending = Promise.resolve({
      data: undefined,
      error: undefined,
      response: new Response('<html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    });
    await expect(request(pending)).rejects.toThrow(
      'Expected a JSON body from the response but got status 200 with content-type text/html'
    );
  });
});

describe('an error it did not', () => {
  it('falls back to the status code for an empty body', () => {
    expect(() => fail(500, null)).toThrow('Request failed with status 500');
  });

  it('ignores a body whose fields are the wrong shape', () => {
    expect(() => fail(500, { detail: { nested: true } })).toThrow('Request failed with status 500');
  });

  it('ignores an empty string, which explains nothing', () => {
    expect(() => fail(502, { detail: '   ', title: '' })).toThrow('Request failed with status 502');
  });
});
