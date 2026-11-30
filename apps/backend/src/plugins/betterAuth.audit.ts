import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AuditAction, auditLog } from '../lib/logger/audit.js';

/**
 * Audit trail for signing in and out.
 *
 * `AuditAction` has declared LOGIN_SUCCESS, LOGIN_FAILURE and LOGOUT since the
 * module was written and none of the three had ever been emitted — the events a
 * security review asks about first were the ones the product did not record.
 *
 * Better Auth owns its endpoints and is mounted as a single catch-all route, so
 * the hook is the response: the path says which action it was, the status says
 * whether it worked. That is coarser than Better Auth's own hooks but it cannot
 * drift from what the endpoint actually did, which the hooks can.
 */

/** Better Auth paths worth a record. Everything else there is session polling. */
const SIGN_IN = /\/auth\/sign-in\//;
const SIGN_OUT = /\/auth\/sign-out\b/;

function emailFrom(request: FastifyRequest): string | undefined {
  const body = request.body as { email?: unknown } | undefined;
  return typeof body?.email === 'string' ? body.email : undefined;
}

export function auditAuthResponse(
  fastify: FastifyInstance,
  request: FastifyRequest,
  status: number
): void {
  const isSignIn = SIGN_IN.test(request.url);
  const isSignOut = SIGN_OUT.test(request.url);
  if (!isSignIn && !isSignOut) return;

  const succeeded = status >= 200 && status < 300;
  const email = emailFrom(request);

  if (isSignOut) {
    auditLog(fastify, {
      action: AuditAction.LOGOUT,
      actor: {
        userId: request.userId ?? 'unknown',
        email: request.user?.email,
        ip: request.ip,
        userAgent: request.headers['user-agent'] || 'unknown',
        organizationId: request.organizationId,
      },
      result: succeeded ? 'success' : 'failure',
    });
    return;
  }

  auditLog(fastify, {
    action: succeeded ? AuditAction.LOGIN_SUCCESS : AuditAction.LOGIN_FAILURE,
    actor: {
      // A failed sign-in has no user yet; the address attempted is the only
      // identity there is, and it is the one worth counting attempts against.
      userId: request.userId ?? 'anonymous',
      email,
      ip: request.ip,
      userAgent: request.headers['user-agent'] || 'unknown',
    },
    target: email ? { type: 'account', id: email } : undefined,
    result: succeeded ? 'success' : 'failure',
    // Never the password, and never the reason the server gave: "no such
    // account" and "wrong password" are the same event to anyone reading this,
    // and telling them apart is how an audit log becomes an oracle.
    ...(succeeded ? {} : { reason: 'rejected' }),
  });
}
