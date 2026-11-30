import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getConfig } from '../env.js';

const SAVED = { ...process.env };

/** Replaces the environment, so a variable set on the machine running the tests cannot leak in. */
function useEnv(vars: Record<string, string>) {
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, { VITEST: 'true', ...vars });
}

beforeEach(() => useEnv({ NODE_ENV: 'test' }));

afterEach(() => {
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, SAVED);
});

describe('defaults', () => {
  it('loads from an environment with nothing set', () => {
    useEnv({});
    const config = getConfig();
    expect(config.PORT).toBe(3001);
    expect(config.RATE_LIMIT_MAX).toBe(100);
    expect(config.RATE_LIMIT_WINDOW).toBe('1 minute');
    expect(config.RETENTION_ENABLED).toBe(false);
    expect(config.RESPONSE_CHECK).toBe(true);
  });

  it('reads set values over the defaults', () => {
    useEnv({ NODE_ENV: 'test', PORT: '4000', RETENTION_ENABLED: 'true', RESPONSE_CHECK: 'false' });
    const config = getConfig();
    expect(config.PORT).toBe(4000);
    expect(config.RETENTION_ENABLED).toBe(true);
    expect(config.RESPONSE_CHECK).toBe(false);
  });

  it('notices a change made after the first read', () => {
    expect(getConfig().PORT).toBe(3001);
    process.env.PORT = '4001';
    expect(getConfig().PORT).toBe(4001);
  });
});

describe('derived from NODE_ENV', () => {
  const secret = 's'.repeat(64);

  it.each([
    [
      'production',
      { LOG_PRETTY: false, LOG_LEVEL: 'info', JOB_RUNNER: true, OFFLINE_MONITOR: true },
    ],
    [
      'development',
      { LOG_PRETTY: true, LOG_LEVEL: 'debug', JOB_RUNNER: true, OFFLINE_MONITOR: true },
    ],
    ['test', { LOG_PRETTY: true, LOG_LEVEL: 'debug', JOB_RUNNER: false, OFFLINE_MONITOR: false }],
  ])('%s', (nodeEnv, expected) => {
    useEnv({ NODE_ENV: nodeEnv, BETTER_AUTH_SECRET: secret });
    expect(getConfig()).toMatchObject(expected);
  });

  it('lets an explicit value win over the NODE_ENV default', () => {
    useEnv({
      NODE_ENV: 'production',
      BETTER_AUTH_SECRET: secret,
      LOG_PRETTY: '1',
      LOG_LEVEL: 'warn',
      JOB_RUNNER: 'false',
      OFFLINE_MONITOR: 'false',
    });
    expect(getConfig()).toMatchObject({
      LOG_PRETTY: true,
      LOG_LEVEL: 'warn',
      JOB_RUNNER: false,
      OFFLINE_MONITOR: false,
    });
  });

  it('keeps pretty logs off outside production only when told to', () => {
    useEnv({ NODE_ENV: 'development', LOG_PRETTY: 'false' });
    expect(getConfig().LOG_PRETTY).toBe(false);
  });
});

describe('SMTP_SECURE', () => {
  it('follows port 465 when unset', () => {
    useEnv({ NODE_ENV: 'test', SMTP_PORT: '465' });
    expect(getConfig().SMTP_SECURE).toBe(true);
    useEnv({ NODE_ENV: 'test', SMTP_PORT: '587' });
    expect(getConfig().SMTP_SECURE).toBe(false);
  });

  it('is what was set, whatever the port', () => {
    useEnv({ NODE_ENV: 'test', SMTP_PORT: '465', SMTP_SECURE: 'false' });
    expect(getConfig().SMTP_SECURE).toBe(false);
  });
});

describe('APP_VERSION', () => {
  it('falls back through npm_package_version to 0.0.0', () => {
    useEnv({ NODE_ENV: 'test' });
    expect(getConfig().APP_VERSION).toBe('0.0.0');
    useEnv({ NODE_ENV: 'test', npm_package_version: '1.2.3' });
    expect(getConfig().APP_VERSION).toBe('1.2.3');
    useEnv({ NODE_ENV: 'test', npm_package_version: '1.2.3', APP_VERSION: '9.9.9' });
    expect(getConfig().APP_VERSION).toBe('9.9.9');
  });
});

describe('a bad environment', () => {
  it('names the variable and the problem', () => {
    useEnv({ NODE_ENV: 'test', PORT: 'abc' });
    expect(() => getConfig()).toThrow(
      'Invalid backend environment:\n- PORT: must have a base-10 integer prefix'
    );
  });

  it('reports every failure at once', () => {
    useEnv({ NODE_ENV: 'test', PORT: 'abc', RATE_LIMIT_MAX: 'xyz' });
    expect(() => getConfig()).toThrow(/- PORT: .*\n- RATE_LIMIT_MAX: /s);
  });

  it('does not echo a secret back', () => {
    const secret = 'short-secret-value';
    useEnv({ NODE_ENV: 'production', BETTER_AUTH_SECRET: secret });
    expect(() => getConfig()).toThrow(/BETTER_AUTH_SECRET/);
    try {
      getConfig();
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });
});
