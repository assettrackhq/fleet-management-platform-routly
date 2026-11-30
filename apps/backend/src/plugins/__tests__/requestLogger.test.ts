import { describe, expect, it } from 'vitest';
import { failureStatus } from '../requestLogger.js';

/**
 * What the access log says a failed request returned.
 *
 * Fastify's `onError` runs before the error handler writes a code, so the reply
 * still says 200 there. Reading it first logged every 401, every 404 and every
 * 500 as a success — the log line said "Request failed" and the field beside it
 * said 200.
 */

describe('the status a failure is logged with', () => {
  it('is the error’s own, which is what the handler will send', () => {
    expect(failureStatus({ statusCode: 200 }, { statusCode: 401 })).toBe(401);
  });

  it('is the error’s own even when the reply already carries a different one', () => {
    expect(failureStatus({ statusCode: 500 }, { statusCode: 409 })).toBe(409);
  });

  it('falls back to the reply when it has already failed', () => {
    // A route that called reply.code(404) and then threw something plain.
    expect(failureStatus({ statusCode: 404 }, new Error('nope'))).toBe(404);
  });

  it('is 500 for an error nobody classified', () => {
    expect(failureStatus({ statusCode: 200 }, new TypeError('x is not a function'))).toBe(500);
  });

  it('is 500 rather than 200 when there is no error object at all', () => {
    expect(failureStatus({ statusCode: 200 }, null)).toBe(500);
    expect(failureStatus({ statusCode: 200 }, undefined)).toBe(500);
  });
});
