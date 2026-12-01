import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flespiEnv, genericEnv, traccarEnv } from '../hostEnv.js';
import { allowUnauthenticatedIngest } from '../ingestAuth.js';

const TOUCHED = ['NODE_ENV', 'ALLOW_UNAUTHENTICATED_INGEST', 'FLESPI_WEBHOOK_SECRET'];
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

describe('allowUnauthenticatedIngest', () => {
  it('is on outside production when the opt-out is set', () => {
    process.env.NODE_ENV = 'development';
    process.env.ALLOW_UNAUTHENTICATED_INGEST = 'true';
    expect(allowUnauthenticatedIngest()).toBe(true);
  });

  it('is hard-ignored in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.ALLOW_UNAUTHENTICATED_INGEST = 'true';
    expect(allowUnauthenticatedIngest()).toBe(false);
    for (const env of [flespiEnv(), traccarEnv(), genericEnv()]) {
      expect(env.allowUnauthenticatedIngest).toBe(false);
    }
  });
});

describe('flespiEnv', () => {
  it('reads the config when called, not when imported', () => {
    process.env.FLESPI_WEBHOOK_SECRET = 'late';
    expect(flespiEnv().webhookSecret).toBe('late');
  });
});
