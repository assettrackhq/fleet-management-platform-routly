import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { z } from 'zod';
import { config } from '../config/env.js';
import { auth } from '../lib/auth.js';
import { DEFAULT_EXCLUDED_PATHS, isExcludedPath } from '../lib/authExclusions.js';
import { assertRequestScope } from '../lib/rbac/apiScopes.js';
import { readApiKeyHeader, resolveApiKey } from '../services/apiKeys/index.js';
import { readOAuthBearer, verifyOAuthAccessToken } from '../services/oauth/index.js';
import { unauthorized } from '../utils/httpErrors.js';

interface AuthPluginOptions {
  excludePaths?: string[];
}

/**
 * Authentication plugin: validates the Better Auth session (cookie or
 * `Authorization: Bearer <token>`) and populates request.user / userId /
 * organizationId / role from the session user (organizationId, role and
 * archivedAt are Better Auth additionalFields on the user).
 */
async function authPlugin(fastify: FastifyInstance, options: AuthPluginOptions) {
  const { excludePaths = [] } = options;

  const nodeEnv = config.NODE_ENV;
  const isExplicitDevelopment = nodeEnv === 'development' || nodeEnv === 'test';
  const skipAuthRequested = config.SKIP_AUTH;

  if (skipAuthRequested && !isExplicitDevelopment) {
    fastify.log.error(
      `SECURITY: SKIP_AUTH=true requires NODE_ENV=development or NODE_ENV=test. Current: ${nodeEnv || 'undefined'}. Ignoring.`
    );
  }

  const skipAuth = skipAuthRequested && isExplicitDevelopment;

  const allExcludedPaths = [
    ...new Set([...DEFAULT_EXCLUDED_PATHS, ...(skipAuth ? ['/v1', '/api'] : []), ...excludePaths]),
  ];

  if (skipAuth) {
    fastify.log.warn('Auth is DISABLED via SKIP_AUTH env variable (non-production only)');
  }

  const shouldSkipAuth = (url: string) => isExcludedPath(url, allExcludedPaths);

  fastify.addHook('onRequest', async (request: FastifyRequest, _reply: FastifyReply) => {
    if (shouldSkipAuth(request.url)) {
      if (skipAuth) {
        const testOrgIdOrSlug = request.headers['x-test-org-id'] as string | undefined;
        const testUserId = request.headers['x-test-user-id'] as string | undefined;
        const testRole = request.headers['x-test-role'] as string | undefined;

        if (testOrgIdOrSlug) {
          // Trusted dev/test header: resolve by organization id OR slug,
          // falling back to the raw value (so a known id works directly).
          const org = await fastify.prisma.organization.findFirst({
            where: {
              ...(z.uuid().safeParse(testOrgIdOrSlug).success
                ? { id: testOrgIdOrSlug }
                : { slug: testOrgIdOrSlug }),
              isActive: true,
            },
            select: { id: true },
          });
          request.organizationId = org?.id ?? testOrgIdOrSlug;
        }
        if (testUserId) request.userId = testUserId;
        if (testRole) request.role = testRole;
      }
      return;
    }

    // A machine credential first, because a session lookup on a request that
    // carries one would be a round trip to Better Auth that can only fail.
    // `readApiKeyHeader` returns null for a bearer token that is not ours, so a
    // browser's session token falls straight through to the branch below.
    const apiKeyToken = readApiKeyHeader(request);
    if (apiKeyToken) {
      const key = await resolveApiKey(fastify, apiKeyToken);
      if (!key) {
        unauthorized('Invalid, expired or revoked API key');
        return;
      }

      // The key acts as the person who made it, at the role the key was given
      // — which is at most theirs. Everything downstream (tenant scoping, the
      // vehicle and group grants, the role guards) then works unchanged,
      // because it reads exactly these three fields.
      request.user = { sub: key.createdById, name: key.name };
      request.userId = key.createdById;
      request.organizationId = key.organizationId;
      request.role = key.role;
      request.apiKeyId = key.id;
      request.actorType = 'API_KEY';
      request.scopes = key.scopes;

      // The scope check sits here, not in each route, so a route nobody
      // thought about is still covered: GET needs `read`, any other method
      // `write`, and the admin area `admin`. The role guards run after it.
      assertRequestScope(request);
      return;
    }

    // An access token an agent got through the OAuth flow. Recognised by its
    // `routly_at_` prefix, so session tokens never pay for this lookup. It
    // acts as the person who consented, limited to the scopes they granted.
    const oauthToken = readOAuthBearer(request);
    if (oauthToken) {
      const principal = await verifyOAuthAccessToken(fastify, oauthToken);
      if (!principal) unauthorized('Invalid, expired or revoked access token');

      request.user = {
        sub: principal.userId,
        email: principal.email,
        name: principal.name ?? undefined,
        roles: [principal.role],
      };
      request.userId = principal.userId;
      request.organizationId = principal.organizationId;
      request.role = principal.role;
      request.actorType = 'OAUTH_CLIENT';
      request.oauthClientId = principal.clientId;
      request.scopes = principal.scopes;
      assertRequestScope(request);
      return;
    }

    const session = await auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });

    if (!session?.user) {
      unauthorized('Missing or invalid session');
      return;
    }

    const user = session.user as typeof session.user & {
      organizationId?: string;
      role?: string;
      archivedAt?: Date | null;
      banned?: boolean | null;
    };

    if (user.banned) {
      unauthorized('User is banned');
      return;
    }
    if (user.archivedAt != null) {
      unauthorized('User is inactive');
      return;
    }
    if (!user.organizationId) {
      unauthorized('User is not assigned to an organization');
      return;
    }

    request.user = {
      sub: user.id,
      email: user.email ?? undefined,
      name: user.name ?? undefined,
      roles: user.role ? [user.role] : undefined,
    };
    request.userId = user.id;
    request.organizationId = user.organizationId;
    request.role = user.role;
    request.actorType = 'USER';
  });

  fastify.log.info(
    { provider: 'better-auth', excludedPaths: allExcludedPaths },
    'Auth plugin initialized'
  );
}

export default fp(authPlugin, {
  name: 'auth',
  fastify: '5.x',
  dependencies: ['prisma'],
});
