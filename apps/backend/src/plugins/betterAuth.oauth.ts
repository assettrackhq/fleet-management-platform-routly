import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { auth } from '../lib/auth.js';
import { AuditAction, auditLog } from '../lib/logger/audit.js';
import { deleteOAuthTokensOf } from '../services/oauth/index.js';

/**
 * What the Better Auth mount does around the OAuth provider that the provider
 * does not do on its own: keeping its client-management endpoints shut,
 * ending agents' tokens when a person's sessions are ended, and recording a
 * consent in the audit log.
 *
 * Paths here are below `/auth`, without the query string.
 */

/**
 * Create, read, list, update, rotate and delete an OAuth client. Nobody uses
 * them here — every client is a metadata document — and the library's default
 * lets any signed-in session call them. `clientPrivileges` in
 * lib/oauth/provider.ts refuses them too; answering 404 first means a future
 * change to that hook cannot open them by accident.
 */
const CLIENT_MANAGEMENT =
  /^\/oauth2\/(?:create-client|get-client|get-clients|update-client|delete-client|client\/)/i;

export function isClientManagementPath(path: string): boolean {
  // Matched on the decoded path with repeated slashes folded, the way a
  // router may read it; a path that does not decode is refused outright.
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return true;
  }
  return CLIENT_MANAGEMENT.test(decoded.replace(/\/{2,}/g, '/'));
}

/** The signed-in person ends their own sessions: a new password, or "sign out everywhere". */
const ENDS_OWN_SESSIONS = new Set([
  '/change-password',
  '/revoke-sessions',
  '/revoke-other-sessions',
]);

/** An administrator ends someone else's, through the Better Auth admin plugin. */
const ENDS_ANOTHERS_SESSIONS = new Set(['/admin/set-user-password', '/admin/revoke-user-sessions']);

const CONSENT = '/oauth2/consent';

type FollowUp =
  | { kind: 'sessions-ended'; userId: string }
  | {
      kind: 'consent';
      userId: string;
      email: string;
      organizationId?: string;
      clientId: string | null;
      scopes: string[];
    };

function bodyOf(request: FastifyRequest): Record<string, unknown> {
  const body = request.body;
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

/**
 * Before Better Auth runs: who the request concerns, for the few paths that
 * need it afterwards. Null for everything else, without a lookup.
 *
 * The session is read first because some of these paths delete it — after a
 * "sign out everywhere" there is nobody left to ask.
 */
export async function followUpFor(request: FastifyRequest, path: string): Promise<FollowUp | null> {
  if (request.method !== 'POST') return null;
  const body = bodyOf(request);

  if (ENDS_ANOTHERS_SESSIONS.has(path)) {
    // Better Auth checks that the caller is an administrator; a refusal is a
    // 4xx, and nothing is done on one.
    return typeof body.userId === 'string' ? { kind: 'sessions-ended', userId: body.userId } : null;
  }
  if (!ENDS_OWN_SESSIONS.has(path) && path !== CONSENT) return null;

  const session = await auth.api
    .getSession({ headers: fromNodeHeaders(request.headers) })
    .catch(() => null);
  if (!session?.user) return null;
  if (path !== CONSENT) return { kind: 'sessions-ended', userId: session.user.id };

  // Accepted consents only; a denial grants nothing worth recording.
  if (body.accept !== true) return null;
  const query = new URLSearchParams(typeof body.oauth_query === 'string' ? body.oauth_query : '');
  const scope = typeof body.scope === 'string' ? body.scope : (query.get('scope') ?? '');
  return {
    kind: 'consent',
    userId: session.user.id,
    email: session.user.email,
    organizationId: (session.user as { organizationId?: string }).organizationId,
    clientId: query.get('client_id'),
    scopes: scope.split(' ').filter(Boolean),
  };
}

/** After Better Auth answered: act on a follow-up, if the request succeeded. */
export async function completeFollowUp(
  fastify: FastifyInstance,
  request: FastifyRequest,
  followUp: FollowUp | null,
  status: number
): Promise<void> {
  if (!followUp || status < 200 || status >= 300) return;

  if (followUp.kind === 'sessions-ended') {
    // Awaited, so the client's next request already finds the tokens gone. A
    // failure is logged rather than turned into an error: the password did
    // change, and saying otherwise would send the person round again.
    try {
      await fastify.prisma.$transaction([...deleteOAuthTokensOf(fastify.prisma, followUp.userId)]);
    } catch (error) {
      request.log.error({ err: error }, 'Could not revoke OAuth tokens after sessions ended');
    }
    return;
  }

  auditLog(fastify, {
    action: AuditAction.OAUTH_APP_AUTHORIZED,
    actor: {
      userId: followUp.userId,
      email: followUp.email,
      ip: request.ip,
      userAgent: request.headers['user-agent'] || 'unknown',
      organizationId: followUp.organizationId,
    },
    target: followUp.clientId ? { type: 'oauth_client', id: followUp.clientId } : undefined,
    scopes: followUp.scopes,
    result: 'success',
  });
}
