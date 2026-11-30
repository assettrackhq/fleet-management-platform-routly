/**
 * Routly as an OAuth 2.1 authorization server: the discovery documents and the
 * challenge an unauthenticated API call gets. Touches no rows, so it shares
 * nothing with the flow tests in oauthProvider.flow.test.ts.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISSUER, PUBLIC, RESOURCE } from './oauthProvider.fixtures.js';

process.env.SKIP_AUTH = 'false';
process.env.NODE_ENV = 'test';
process.env.PUBLIC_URL = 'http://localhost:3000';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;

describeIntegration('OAuth authorization server', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('publishes protected-resource metadata pointing at itself', async () => {
    for (const url of [
      '/.well-known/oauth-protected-resource/api',
      '/.well-known/oauth-protected-resource',
    ]) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode, url).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('*');
      expect(res.json()).toMatchObject({
        resource: RESOURCE,
        authorization_servers: [ISSUER],
        scopes_supported: ['read', 'write', 'commands', 'admin'],
        bearer_methods_supported: ['header'],
      });
    }
  });

  it('publishes authorization-server metadata with PKCE and CIMD, without registration', async () => {
    for (const url of [
      '/.well-known/oauth-authorization-server/api/auth',
      '/.well-known/oauth-authorization-server',
    ]) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode, url).toBe(200);
      const body = res.json();
      expect(body).toMatchObject({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/oauth2/authorize`,
        token_endpoint: `${ISSUER}/oauth2/token`,
        code_challenge_methods_supported: ['S256'],
        authorization_response_iss_parameter_supported: true,
        client_id_metadata_document_supported: true,
      });
      expect(body.registration_endpoint).toBeUndefined();
      expect(body.scopes_supported).not.toContain('commands:control');
    }
  });

  it('answers an unauthenticated API call with a challenge naming the metadata', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/vehicles' });
    expect(res.statusCode).toBe(401);
    expect(res.headers['www-authenticate']).toBe(
      `Bearer resource_metadata="${PUBLIC}/.well-known/oauth-protected-resource/api"`
    );
  });
});
