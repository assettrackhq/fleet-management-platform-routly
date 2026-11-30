import { afterEach, describe, expect, it } from 'vitest';
import { loadSsoConfig, SsoConfigError } from '../ssoConfig.js';

/**
 * Half-configured single sign-on is worse than none.
 *
 * A deployment that boots with an issuer and no client secret shows a button
 * that fails at the redirect, and the person who finds out is a driver at six
 * in the morning. Every case here is the boot refusing instead.
 */

const ORIGINAL = { ...process.env };

function configure(values: Record<string, string | undefined>) {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('OIDC_')) delete process.env[key];
  }
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) process.env[key] = value;
  }
}

afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe('not configured', () => {
  it('is simply off', () => {
    configure({});
    expect(loadSsoConfig()).toBeNull();
  });

  it('treats an empty string as unset, the way compose passes one', () => {
    // `${OIDC_ISSUER:-}` yields "" rather than dropping the variable.
    configure({ OIDC_ISSUER: '   ' });
    expect(loadSsoConfig()).toBeNull();
  });
});

describe('configured', () => {
  it('derives the discovery document from the issuer', () => {
    configure({
      OIDC_ISSUER: 'https://sso.example.com/realms/fleet/',
      OIDC_CLIENT_ID: 'routly',
      OIDC_CLIENT_SECRET: 'shh',
    });

    const config = loadSsoConfig();

    expect(config?.discoveryUrl).toBe(
      'https://sso.example.com/realms/fleet/.well-known/openid-configuration'
    );
    expect(config?.providerId).toBe('sso');
    expect(config?.scopes).toEqual(['openid', 'profile', 'email']);
  });

  it('keeps sign-up off unless asked, because the product is invite-only', () => {
    configure({
      OIDC_ISSUER: 'https://sso.example.com',
      OIDC_CLIENT_ID: 'routly',
      OIDC_CLIENT_SECRET: 'shh',
    });
    expect(loadSsoConfig()?.allowSignUp).toBe(false);
  });

  it('takes a discovery URL directly for a provider that does not follow the spec', () => {
    configure({
      OIDC_DISCOVERY_URL: 'https://odd.example.com/oidc/config',
      OIDC_CLIENT_ID: 'routly',
      OIDC_CLIENT_SECRET: 'shh',
    });
    expect(loadSsoConfig()?.discoveryUrl).toBe('https://odd.example.com/oidc/config');
  });
});

describe('configured wrongly', () => {
  it('refuses an issuer with no client credentials', () => {
    configure({ OIDC_ISSUER: 'https://sso.example.com' });
    expect(() => loadSsoConfig()).toThrow(SsoConfigError);
  });

  it('refuses an issuer that is not a URL', () => {
    configure({
      OIDC_ISSUER: 'sso.example.com',
      OIDC_CLIENT_ID: 'routly',
      OIDC_CLIENT_SECRET: 'shh',
    });
    expect(() => loadSsoConfig()).toThrow(/not a URL/);
  });

  it('refuses sign-up with nowhere to put the user', () => {
    // Every query in the product is tenant-scoped, so a user with no
    // organisation is created and can then see nothing at all.
    configure({
      OIDC_ISSUER: 'https://sso.example.com',
      OIDC_CLIENT_ID: 'routly',
      OIDC_CLIENT_SECRET: 'shh',
      OIDC_ALLOW_SIGNUP: 'true',
    });
    expect(() => loadSsoConfig()).toThrow(/OIDC_DEFAULT_ORGANIZATION_ID/);
  });

  it('refuses a role that is not one', () => {
    configure({
      OIDC_ISSUER: 'https://sso.example.com',
      OIDC_CLIENT_ID: 'routly',
      OIDC_CLIENT_SECRET: 'shh',
      OIDC_DEFAULT_ROLE: 'SUPER_ADMIN',
    });
    // SUPER_ADMIN deliberately absent: nobody should be provisioned into the
    // role that crosses tenants by a redirect from an outside system.
    expect(() => loadSsoConfig()).toThrow(/OIDC_DEFAULT_ROLE/);
  });
});
