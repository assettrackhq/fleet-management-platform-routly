import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import errorHandler from '../errorHandler.js';

/**
 * The shape of every 400 this API returns.
 *
 * Validation failures are surfaced by reading `issues` off a ZodError, so the
 * response body is only as stable as the validation library. Moving from zod 3
 * to zod 4 changed how issues are built; nothing in the type system or the unit
 * tests would have caught the field paths or codes shifting underneath, because
 * the handler just forwards whatever zod produced.
 */
async function appThatRejects(schema: z.ZodTypeAny) {
  const app = Fastify();
  await app.register(errorHandler);
  app.post('/thing', async (request) => schema.parse(request.body));
  return app;
}

describe('validation error responses', () => {
  it('names the offending field and why', async () => {
    const app = await appThatRejects(z.object({ name: z.string(), age: z.number() }));

    const response = await app.inject({
      method: 'POST',
      url: '/thing',
      payload: { name: 'ok', age: 'not a number' },
    });
    const body = response.json();

    expect(response.statusCode).toBe(400);
    expect(body.title).toBe('Validation Error');
    expect(body.errors).toHaveLength(1);
    expect(body.errors[0].field).toBe('age');
    expect(body.errors[0].code).toBeTruthy();
    expect(body.errors[0].message).toBeTruthy();

    await app.close();
  });

  it('joins a nested path with dots, so the client can find the field', async () => {
    const app = await appThatRejects(
      z.object({ trigger: z.object({ config: z.object({ value: z.number() }) }) })
    );

    const response = await app.inject({
      method: 'POST',
      url: '/thing',
      payload: { trigger: { config: { value: 'x' } } },
    });

    expect(response.json().errors[0].field).toBe('trigger.config.value');

    await app.close();
  });

  it('reports an index for a bad array element', async () => {
    const app = await appThatRejects(z.object({ ids: z.array(z.string()) }));

    const response = await app.inject({
      method: 'POST',
      url: '/thing',
      payload: { ids: ['a', 2] },
    });

    expect(response.json().errors[0].field).toBe('ids.1');

    await app.close();
  });

  it('lists every problem, not just the first', async () => {
    const app = await appThatRejects(z.object({ a: z.string(), b: z.string() }));

    const response = await app.inject({ method: 'POST', url: '/thing', payload: {} });

    expect(
      response
        .json()
        .errors.map((e: { field: string }) => e.field)
        .sort()
    ).toEqual(['a', 'b']);

    await app.close();
  });

  it('accepts a valid payload without complaint', async () => {
    const app = await appThatRejects(z.object({ name: z.string() }));

    const response = await app.inject({
      method: 'POST',
      url: '/thing',
      payload: { name: 'ok' },
    });

    expect(response.statusCode).toBe(200);

    await app.close();
  });
});
