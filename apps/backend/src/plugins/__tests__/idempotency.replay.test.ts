import { afterEach, describe, expect, it } from 'vitest';
import { closeHarness, harness, post } from './idempotency.fixtures.js';

afterEach(closeHarness);

describe('Idempotency-Key', () => {
  it('leaves requests without the header alone', async () => {
    const { app, calls } = await harness();
    await post(app, '/v1/things', { a: 1 });
    const second = await post(app, '/v1/things', { a: 1 });

    expect(calls.count).toBe(2);
    expect(second.headers['idempotent-replayed']).toBeUndefined();
  });

  it('replays the first answer — status, body, content type, Location — without running twice', async () => {
    const { app, calls } = await harness();
    const headers = { 'idempotency-key': 'create-thing-1' };
    const first = await post(app, '/v1/things', { a: 1 }, headers);
    const retry = await post(app, '/v1/things', { a: 1 }, headers);

    expect(calls.count).toBe(1);
    expect(retry.statusCode).toBe(201);
    expect(retry.body).toBe(first.body);
    expect(retry.headers['content-type']).toBe(first.headers['content-type']);
    expect(retry.headers.location).toBe('/v1/things/1');
    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(first.headers['idempotent-replayed']).toBeUndefined();
  });

  it('refuses the same key with a different body (422)', async () => {
    const { app, calls } = await harness();
    const headers = { 'idempotency-key': 'k' };
    await post(app, '/v1/things', { a: 1 }, headers);
    const reused = await post(app, '/v1/things', { a: 2 }, headers);

    expect(reused.statusCode).toBe(422);
    expect(reused.json()).toMatchObject({ status: 422, errorCode: 'IDEMPOTENCY_KEY_REUSED' });
    expect(calls.count).toBe(1);
  });

  it('answers 409 while the first request is still running', async () => {
    const { app, calls, release } = await harness();
    const headers = { 'idempotency-key': 'slow' };
    const first = post(app, '/v1/slow', {}, headers);
    await new Promise((resolve) => setTimeout(resolve, 20));

    const meanwhile = await post(app, '/v1/slow', {}, headers);
    expect(meanwhile.statusCode).toBe(409);
    expect(meanwhile.headers['retry-after']).toBe('1');

    release();
    expect((await first).statusCode).toBe(200);
    expect((await post(app, '/v1/slow', {}, headers)).headers['idempotent-replayed']).toBe('true');
    expect(calls.count).toBe(1);
  });

  it('keeps no 5xx, so the client may retry for real', async () => {
    const { app, calls } = await harness();
    const headers = { 'idempotency-key': 'boom' };
    expect((await post(app, '/v1/broken', {}, headers)).statusCode).toBe(500);
    expect((await post(app, '/v1/broken', {}, headers)).statusCode).toBe(500);
    expect(calls.count).toBe(2);
  });

  it.each([409, 423, 429])('keeps no %i, which only says "not now"', async (status) => {
    const { app, calls } = await harness();
    app.post('/v1/refused', async (_request, reply) => {
      calls.count += 1;
      return calls.count === 1 ? reply.code(status).send({ status }) : { ok: true };
    });
    const headers = { 'idempotency-key': `refused-${status}` };
    expect((await post(app, '/v1/refused', {}, headers)).statusCode).toBe(status);
    const retry = await post(app, '/v1/refused', {}, headers);

    expect(retry.statusCode).toBe(200);
    expect(retry.headers['idempotent-replayed']).toBeUndefined();
    expect(calls.count).toBe(2);
  });

  it('keeps no answer over 1 MB', async () => {
    const { app, calls } = await harness();
    const headers = { 'idempotency-key': 'big' };
    await post(app, '/v1/big', {}, headers);
    const again = await post(app, '/v1/big', {}, headers);

    expect(calls.count).toBe(2);
    expect(again.headers['idempotent-replayed']).toBeUndefined();
  });

  it('scopes keys per caller: two users with the same key both run', async () => {
    const { app, calls } = await harness();
    await post(app, '/v1/things', { a: 1 }, { 'idempotency-key': 'same', 'x-user': 'alice' });
    const bob = await post(
      app,
      '/v1/things',
      { a: 1 },
      { 'idempotency-key': 'same', 'x-user': 'bob' }
    );

    expect(calls.count).toBe(2);
    expect(bob.headers['idempotent-replayed']).toBeUndefined();
  });

  it('refuses a malformed key with 400', async () => {
    const { app, calls } = await harness();
    const tooLong = await post(app, '/v1/things', {}, { 'idempotency-key': 'k'.repeat(256) });
    const control = await post(app, '/v1/things', {}, { 'idempotency-key': 'tab\there' });

    expect(tooLong.statusCode).toBe(400);
    expect(control.statusCode).toBe(400);
    expect(calls.count).toBe(0);
  });
});
