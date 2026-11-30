import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { oauthProvider } from '@better-auth/oauth-provider';
import { OAUTH_GRANTABLE_SCOPES } from '@routly/shared';
import {
  hashOAuthToken,
  OAUTH_ACCESS_TOKEN_PREFIX,
  OAUTH_ACCESS_TOKEN_TTL_SECONDS,
  OAUTH_REFRESH_TOKEN_PREFIX,
  OAUTH_REFRESH_TOKEN_TTL_SECONDS,
  oauthConfig,
} from './config.js';

/**
 * Routly as an OAuth 2.1 authorization server, so an AI agent (an MCP client:
 * Claude, ChatGPT, Copilot) can act for a person without being handed an API
 * key. Follows the MCP authorization spec of 2026-07-28.
 *
 * - Authorization code + PKCE only; the library accepts S256 and nothing else.
 *   No client-credentials grant: a machine acting for nobody is what API keys
 *   are for.
 * - Clients identify themselves with a Client ID Metadata Document: the
 *   `client_id` is an HTTPS URL and the record is built from what it serves.
 *   Dynamic client registration stays off, so nobody mints clients here — and
 *   neither does a signed-in person: see `clientPrivileges` below.
 * - Access tokens are opaque (`routly_at_…`), stored as a digest, and bound to
 *   one audience, the API (RFC 8707). The API verifies them in-process with
 *   one indexed read — see `services/oauth/verifyAccessToken.ts`. No JWT plugin:
 *   nothing outside this process needs to verify a token offline, and an opaque
 *   token can be revoked the moment a person disconnects the app.
 * - Scopes are `OAUTH_GRANTABLE_SCOPES`; `commands:control` (stopping an engine)
 *   is never on offer. `offline_access` is what asks for a refresh token.
 * - The login and consent pages are the web app's `/login` and
 *   `/oauth/consent`; the provider sends the browser there with a signed query.
 */

/** What an agent may be granted, plus the scope that asks for refresh tokens. */
export const OAUTH_SUPPORTED_SCOPES = [...OAUTH_GRANTABLE_SCOPES, 'offline_access'];

/**
 * Who may create, read, update, rotate or delete an OAuth client through the
 * provider's management endpoints (`/oauth2/create-client` and friends): nobody.
 *
 * The library's default when no hook is given is "any signed-in session", so
 * leaving it out let every USER in every tenant register a client with any
 * redirect URI and any name — an app that would then appear on a consent
 * screen as whatever it chose to call itself. Routly has no managed clients:
 * every client is a metadata document, created by the provider on first use
 * without passing through this hook. The paths are also answered 404 before
 * they reach Better Auth (`plugins/betterAuth.ts`); this is the second lock.
 */
function denyClientManagement(): boolean {
  return false;
}

export function oauthPlugins() {
  const resource = oauthConfig?.resource;

  return [
    oauthProvider({
      loginPage: '/login',
      consentPage: '/oauth/consent',
      scopes: OAUTH_SUPPORTED_SCOPES,
      grantTypes: ['authorization_code', 'refresh_token'],
      allowDynamicClientRegistration: false,
      allowUnauthenticatedClientRegistration: false,
      clientPrivileges: denyClientManagement,
      // The resource admin endpoints are server-only already; the library's
      // default for them is the same "any session" as for clients.
      resourcePrivileges: denyClientManagement,
      disableJwtPlugin: true,
      accessTokenExpiresIn: OAUTH_ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenExpiresIn: OAUTH_REFRESH_TOKEN_TTL_SECONDS,
      // Rotation is always on; a rotated refresh token presented again is
      // treated as theft and ends the whole family.
      refreshTokenReuseInterval: 0,
      prefix: {
        opaqueAccessToken: OAUTH_ACCESS_TOKEN_PREFIX,
        refreshToken: OAUTH_REFRESH_TOKEN_PREFIX,
      },
      storeTokens: { hash: hashOAuthToken },
      // One resource, the API. Seeded on first boot (insert-only, so an edit
      // made in the database survives a restart). Every client may ask for it:
      // a metadata-document client is created on first use and is linked to
      // nothing, so per-client linking would refuse every one of them.
      resources: resource
        ? [{ identifier: resource, name: 'Routly API', allowedScopes: OAUTH_SUPPORTED_SCOPES }]
        : [],
      enforcePerClientResources: false,
    }),
    cimd({
      // Resolves DNS once, refuses private and loopback addresses and pins the
      // connection, so a metadata URL cannot be pointed at the internal network.
      fetchClientMetadataResource,
      metadataProfile: 'mcp-2026-07-28',
    }),
  ];
}
