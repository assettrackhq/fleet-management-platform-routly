import { config } from '../config/env.js';

/**
 * Single sign-on, read from the environment.
 *
 * One OIDC provider, discovered rather than hand-configured: an issuer URL is
 * the one thing every identity provider agrees on, and everything else —
 * authorization endpoint, token endpoint, JWKS — comes out of
 * `/.well-known/openid-configuration`. Keycloak, Authentik, Zitadel, Okta,
 * Entra ID and Google all publish one.
 *
 * Off unless `OIDC_ISSUER` is set. A self-hoster with no identity provider
 * should see no sign-in button for one.
 *
 * note: one provider, not a list. Two would mean a table and an admin screen
 * to manage it, and the fleets that need two are the fleets that have already
 * put an identity broker in front — which is one issuer again. The upgrade
 * path is a `SsoProvider` model read at boot, with this as its default row.
 */

type SsoRole = 'USER' | 'MANAGER' | 'ADMIN';

export interface SsoConfig {
  providerId: string;
  name: string;
  discoveryUrl: string;
  clientId: string;
  clientSecret: string;
  scopes: string[];
  /**
   * Whether somebody the identity provider knows, and Routly does not, becomes
   * a user. Off by default: Routly is invite-only, and a corporate IdP usually
   * knows everybody in the building rather than everybody in the fleet.
   */
  allowSignUp: boolean;
  /** Which organisation a provisioned user lands in. Required to sign up. */
  organizationId: string | null;
  defaultRole: SsoRole;
}

const ROLES: SsoRole[] = ['USER', 'MANAGER', 'ADMIN'];

function env(
  name: Exclude<Extract<keyof typeof config, `OIDC_${string}`>, 'OIDC_ALLOW_SIGNUP'>
): string | undefined {
  const value = config[name]?.trim();
  return value && value !== '' ? value : undefined;
}

/**
 * The discovery document, from the issuer.
 *
 * The spec says it is the issuer plus `/.well-known/openid-configuration`, and
 * every provider worth supporting follows it. `OIDC_DISCOVERY_URL` exists for
 * the ones that do not.
 */
function discoveryFor(issuer: string): string {
  return `${issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`;
}

export class SsoConfigError extends Error {}

/**
 * Null when SSO is not configured. Throws when it is configured wrongly —
 * booting with a half-configured identity provider means a sign-in button that
 * fails at the redirect, which is a worse failure than refusing to start.
 */
export function loadSsoConfig(): SsoConfig | null {
  const issuer = env('OIDC_ISSUER');
  const discoveryOverride = env('OIDC_DISCOVERY_URL');
  if (!issuer && !discoveryOverride) return null;

  const clientId = env('OIDC_CLIENT_ID');
  const clientSecret = env('OIDC_CLIENT_SECRET');
  if (!clientId || !clientSecret) {
    throw new SsoConfigError(
      'OIDC_ISSUER is set but OIDC_CLIENT_ID or OIDC_CLIENT_SECRET is missing. Refusing to boot with a half-configured identity provider.'
    );
  }

  if (issuer && !discoveryOverride) {
    try {
      new URL(issuer);
    } catch {
      throw new SsoConfigError(`OIDC_ISSUER is not a URL: ${issuer}`);
    }
  }

  const allowSignUp = config.OIDC_ALLOW_SIGNUP;
  const organizationId = env('OIDC_DEFAULT_ORGANIZATION_ID') ?? null;
  if (allowSignUp && !organizationId) {
    // A user without an organisation would be created and then be unable to
    // read anything: every query in the product is tenant-scoped.
    throw new SsoConfigError(
      'OIDC_ALLOW_SIGNUP=true requires OIDC_DEFAULT_ORGANIZATION_ID: a user with no organisation can see nothing.'
    );
  }

  const roleCandidate = env('OIDC_DEFAULT_ROLE') ?? 'USER';
  if (!ROLES.includes(roleCandidate as SsoRole)) {
    throw new SsoConfigError(`OIDC_DEFAULT_ROLE must be one of ${ROLES.join(', ')}`);
  }

  return {
    providerId: env('OIDC_PROVIDER_ID') ?? 'sso',
    name: env('OIDC_PROVIDER_NAME') ?? 'Single sign-on',
    discoveryUrl: discoveryOverride ?? discoveryFor(issuer as string),
    clientId,
    clientSecret,
    scopes: (env('OIDC_SCOPES') ?? 'openid profile email').split(/[\s,]+/).filter(Boolean),
    allowSignUp,
    organizationId,
    defaultRole: roleCandidate as SsoRole,
  };
}
