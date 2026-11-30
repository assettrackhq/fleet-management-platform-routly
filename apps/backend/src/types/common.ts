import type { Event } from './event.js';

export interface CalculatorResult {
  newState: Record<string, unknown>;
  events: Event[];
}

interface JWTPayload {
  sub: string;
  email?: string;
  name?: string;
  iss?: string;
  aud?: string | string[];
  exp?: number;
  iat?: number;
  permissions?: string[];
  roles?: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: JWTPayload;
    organizationId?: string;
    userId?: string;
    role?: string;
    /**
     * Set when the caller authenticated with an API key rather than a session.
     *
     * Routes that administer credentials read this and refuse: a key must not
     * be able to mint another key, or revoking the one that leaked does not
     * end the incident.
     */
    apiKeyId?: string;
    /**
     * What the machine credential behind this request is trusted with (see
     * `@routly/shared` API_SCOPES). Undefined for a browser session, which is
     * limited by role alone; checked in `lib/rbac/apiScopes.ts`.
     */
    scopes?: readonly string[];
    /** Who is acting: the person themselves, or a credential they issued. */
    actorType?: 'USER' | 'API_KEY' | 'OAUTH_CLIENT';
    /** Set when the caller authenticated with an OAuth access token. */
    oauthClientId?: string;
    /**
     * Set when the request carried an Idempotency-Key the store could not
     * honour (Redis down), so it runs without replay protection. See
     * `plugins/idempotency.ts`.
     */
    idempotencyUnprotected?: boolean;
  }
}
