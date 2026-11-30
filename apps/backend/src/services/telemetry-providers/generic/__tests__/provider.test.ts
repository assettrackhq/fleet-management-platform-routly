import type { FastifyRequest } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GenericHttpProvider } from '../index.js';

const TOUCHED = ['NODE_ENV', 'ALLOW_UNAUTHENTICATED_INGEST', 'GENERIC_WEBHOOK_SECRET'];
const original: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of TOUCHED) original[key] = process.env[key];
  for (const key of TOUCHED) delete process.env[key];
});

afterEach(() => {
  for (const key of TOUCHED) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
});

/** Minimal FastifyRequest stand-in covering only what verifyAuth reads. */
function request(headers: Record<string, string> = {}): FastifyRequest {
  return { headers } as unknown as FastifyRequest;
}

describe('GenericHttpProvider.verifyAuth', () => {
  const provider = new GenericHttpProvider();

  it('fails closed with 500 when no secret is configured outside production', () => {
    process.env.NODE_ENV = 'test';
    expect(provider.verifyAuth(request())).toEqual({
      code: 500,
      body: { success: false, error: 'Webhook secret not configured' },
    });
  });

  it('accepts an unauthenticated request when ALLOW_UNAUTHENTICATED_INGEST is on', () => {
    process.env.NODE_ENV = 'test';
    process.env.ALLOW_UNAUTHENTICATED_INGEST = 'true';
    expect(provider.verifyAuth(request())).toBeNull();
  });

  it('ignores ALLOW_UNAUTHENTICATED_INGEST in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.ALLOW_UNAUTHENTICATED_INGEST = 'true';
    expect(provider.verifyAuth(request())?.code).toBe(500);
  });

  it('accepts the configured secret in the x-webhook-secret header', () => {
    process.env.GENERIC_WEBHOOK_SECRET = 'right';
    expect(provider.verifyAuth(request({ 'x-webhook-secret': 'right' }))).toBeNull();
  });

  it('rejects a missing or wrong secret header with 401', () => {
    process.env.GENERIC_WEBHOOK_SECRET = 'right';
    expect(provider.verifyAuth(request())?.code).toBe(401);
    expect(provider.verifyAuth(request({ 'x-webhook-secret': 'wrong' }))?.code).toBe(401);
  });
});
