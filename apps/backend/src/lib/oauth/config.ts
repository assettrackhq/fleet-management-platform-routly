import { createHash } from 'node:crypto';
import { config } from '../../config/env.js';

/**
 * Where Routly is reachable from outside, and what that makes it as an OAuth
 * authorization server. Read from the environment, with no database or Better
 * Auth import, so the rules can be tested on their own.
 *
 * One variable, `PUBLIC_URL`: the origin a browser opens (for example
 * `https://fms.routly.app`). Everything an agent needs is derived from it,
 * because the deployment contract is fixed — nginx and the Vite proxy serve
 * the API under `/api` and strip that prefix before the backend sees it:
 *
 * - the protected resource (RFC 8707 / RFC 9728) is `${PUBLIC_URL}/api`, the
 *   audience every access token must carry;
 * - the authorization server's issuer is `${PUBLIC_URL}/api/auth`, the public
 *   home of the Better Auth handler mounted at `/auth`;
 * - discovery lives at `${PUBLIC_URL}/.well-known/oauth-*`, which nginx and
 *   Vite forward to the backend unchanged.
 *
 * Off unless `PUBLIC_URL` is set. Without it nobody can say which URL the
 * tokens are for, and advertising guessed URLs to an agent is worse than
 * advertising none: discovery answers 404 and every bearer token that is not
 * an API key or a session is refused.
 */

export interface OAuthConfig {
  /** `https://fms.routly.app`, no trailing slash. */
  publicUrl: string;
  /** The API as a protected resource: the required `aud` of every access token. */
  resource: string;
  /** Better Auth's public base URL, and so the authorization server's issuer. */
  issuer: string;
  /** RFC 9728 metadata for `resource`, path-inserted as §3.1 describes. */
  resourceMetadataUrl: string;
}

export function loadOAuthConfig(env: { PUBLIC_URL?: string }): OAuthConfig | null {
  const raw = env.PUBLIC_URL?.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`PUBLIC_URL is not a URL: ${raw}`);
  }
  if (url.pathname.replace(/\/+$/, '') !== '' || url.search || url.hash) {
    throw new Error(`PUBLIC_URL must be an origin with no path, e.g. https://fms.example.com`);
  }
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  // OAuth 2.1 requires TLS for every endpoint except a developer's own machine.
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new Error(`PUBLIC_URL must use https (http only for localhost): ${raw}`);
  }

  const publicUrl = url.origin;
  return {
    publicUrl,
    resource: `${publicUrl}/api`,
    issuer: `${publicUrl}/api/auth`,
    resourceMetadataUrl: `${publicUrl}/.well-known/oauth-protected-resource/api`,
  };
}

export const oauthConfig = loadOAuthConfig(config);

/**
 * Prefixes on the tokens the provider hands out (it does not store them).
 *
 * The access-token prefix is what lets the auth plugin tell an OAuth token
 * from a Better Auth session token without a database round trip: a session
 * token is 32 alphanumerics (or `token.signature`), an API key starts `rk_`,
 * and only this starts `routly_at_`. It also lets a secret scanner find one
 * pasted into a commit, for the same reason API keys carry `rk_`.
 */
export const OAUTH_ACCESS_TOKEN_PREFIX = 'routly_at_';
export const OAUTH_REFRESH_TOKEN_PREFIX = 'routly_rt_';

/** Access tokens live an hour; the client refreshes, rotating its refresh token. */
export const OAUTH_ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const OAUTH_REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * How the provider stores opaque tokens and codes, and how the API looks an
 * access token up: SHA-256, base64url, of the value after the prefix.
 *
 * Passed to the provider as `storeTokens.hash` rather than relying on its
 * default, so the verifier and the issuer share this one definition instead of
 * the verifier re-implementing a library detail. SHA-256 rather than a KDF for
 * the reason API keys use it: 32 random characters leave a brute force nothing
 * to exploit, and this runs on every request an agent makes.
 */
export function hashOAuthToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}
