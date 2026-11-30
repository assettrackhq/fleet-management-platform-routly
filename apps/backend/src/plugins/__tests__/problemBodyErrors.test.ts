import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import errorHandler, { AppError } from '../errorHandler.js';

/**
 * A thrown value that is already an RFC 7807 body keeps its status.
 *
 * `@fastify/rate-limit` builds its own problem document in
 * `errorResponseBuilder` and throws the plain object, which carries `status`
 * and no `statusCode`. The handler's fallback reads `statusCode`, so every
 * throttled request answered 500 "An unexpected error occurred": a client could
 * not tell it had been rate-limited, the `retryAfter` the limiter had computed
 * never left the server, and each one was logged at severity high as an
 * internal fault.
 */
async function appThatThrows(thrown: unknown) {
  const app = Fastify();
  await app.register(errorHandler);
  app.get('/thing', async () => {
    throw thrown;
  });
  return app;
}

const RATE_LIMITED = {
  type: 'https://httpstatuses.com/429',
  title: 'Too Many Requests',
  status: 429,
  detail: 'Rate limit exceeded. Try again in 60 seconds.',
  instance: '/v1/admin/partners',
  traceId: 'from-the-limiter',
  errorCode: 'RATE_LIMIT_EXCEEDED',
  retryAfter: 60,
};

describe('an error that is already a problem document', () => {
  it('answers with its own status and reason', async () => {
    const app = await appThatThrows(RATE_LIMITED);

    const response = await app.inject({ method: 'GET', url: '/thing' });
    const body = response.json();

    expect(response.statusCode).toBe(429);
    expect(body.errorCode).toBe('RATE_LIMIT_EXCEEDED');
    expect(body.detail).toBe('Rate limit exceeded. Try again in 60 seconds.');
    expect(body.retryAfter).toBe(60);

    await app.close();
  });

  it('fills in the instance when the thrower left it out', async () => {
    const { instance, ...withoutInstance } = RATE_LIMITED;
    const app = await appThatThrows(withoutInstance);

    expect((await app.inject({ method: 'GET', url: '/thing' })).json().instance).toBe('/thing');

    await app.close();
  });

  it('does not mistake an ordinary Error for one', async () => {
    const app = await appThatThrows(new Error('something came apart'));

    const response = await app.inject({ method: 'GET', url: '/thing' });

    expect(response.statusCode).toBe(500);
    expect(response.json().detail).toBe('An unexpected error occurred');

    await app.close();
  });

  it('leaves AppError to its own branch', async () => {
    const app = await appThatThrows(new AppError(404, 'NOT_FOUND', 'Partner not found'));

    const response = await app.inject({ method: 'GET', url: '/thing' });

    expect(response.statusCode).toBe(404);
    expect(response.json().detail).toBe('Partner not found');

    await app.close();
  });
});
