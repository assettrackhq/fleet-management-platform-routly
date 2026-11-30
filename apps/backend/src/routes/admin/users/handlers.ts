import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { auth } from '../../../lib/auth.js';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { findOrganizationById } from '../../../services/organizations/store.js';
import {
  deactivateUserAccount,
  findUserById,
  revokeUserSessions,
  updateUserAccount,
} from '../../../services/users/admin.js';
import { badRequest, notFound } from '../../../utils/httpErrors.js';
import { createUserSchema, serializeUser, type UserParams, updateUserSchema } from './schemas.js';

/**
 * Every write here is audited. User and role changes are the events a customer's
 * security review asks about, and they were the ones the audit module declared
 * and never emitted.
 */

export async function createUser(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const data = createUserSchema.parse(request.body);

  const org = await findOrganizationById(fastify, data.organizationId);
  if (!org) {
    badRequest('Organization not found');
  }

  // Better Auth admin API creates the identity + password account.
  // organizationId is a Better Auth additionalField passed via `data`.
  const created = await auth.api.createUser({
    body: {
      email: data.email,
      password: data.password,
      name: data.name,
      role: data.role,
      data: { organizationId: data.organizationId },
    },
    headers: fromNodeHeaders(request.headers),
  });

  auditLog(fastify, {
    action: AuditAction.USER_CREATED,
    actor: buildAuditActor(request),
    target: { type: 'user', id: created.user.id, name: data.email },
    changes: { after: { email: data.email, role: data.role, organizationId: org.id } },
    result: 'success',
  });

  return reply.status(201).send({ id: created.user.id, email: created.user.email });
}

export async function updateUser(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Params: UserParams }>,
  reply: FastifyReply
) {
  const data = updateUserSchema.parse(request.body);

  const existing = await findUserById(fastify, request.params.id);
  if (!existing) {
    notFound('User not found');
  }
  if (data.organizationId) {
    const org = await findOrganizationById(fastify, data.organizationId);
    if (!org) {
      badRequest('Organization not found');
    }
  }

  const user = await updateUserAccount(fastify, request.params.id, data);

  // A role change is its own event: it is the one a security review looks for,
  // and burying it inside a generic update makes it unsearchable.
  const roleChanged = data.role !== undefined && data.role !== existing.role;
  auditLog(fastify, {
    action: roleChanged ? AuditAction.USER_ROLE_CHANGED : AuditAction.USER_UPDATED,
    actor: buildAuditActor(request),
    target: { type: 'user', id: user.id, name: user.email },
    changes: {
      before: {
        role: existing.role,
        isActive: existing.archivedAt === null,
        email: existing.email,
      },
      after: { role: user.role, isActive: user.archivedAt === null, email: user.email },
    },
    result: 'success',
  });

  return reply.send(serializeUser(user));
}

export async function deactivateUser(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Params: UserParams }>,
  reply: FastifyReply
) {
  const existing = await findUserById(fastify, request.params.id);
  if (!existing) {
    notFound('User not found');
  }

  // Deactivating without closing the sessions leaves the account working until
  // whatever token it holds expires, which is not what "deactivate" promises.
  // The OAuth tokens go too; the verifier refuses an inactive user's anyway,
  // but a row that can never be used again is not worth keeping.
  const revoked = await deactivateUserAccount(fastify, request.params.id);

  auditLog(fastify, {
    action: AuditAction.USER_DELETED,
    actor: buildAuditActor(request),
    target: { type: 'user', id: existing.id, name: existing.email },
    changes: { before: { isActive: true }, after: { isActive: false } },
    sessionsRevoked: revoked,
    result: 'success',
  });

  return reply.status(204).send();
}

export async function revokeSessions(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Params: UserParams }>,
  reply: FastifyReply
) {
  const existing = await findUserById(fastify, request.params.id);
  if (!existing) {
    notFound('User not found');
  }

  // An agent the person authorised holds a refresh token that outlives every
  // session; "signed out everywhere" has to include it, or the lost laptop's
  // MCP client keeps working for weeks.
  const revoked = await revokeUserSessions(fastify, request.params.id);

  auditLog(fastify, {
    action: AuditAction.LOGOUT,
    actor: buildAuditActor(request),
    target: { type: 'user', id: existing.id, name: existing.email },
    sessionsRevoked: revoked,
    reason: 'revoked by administrator',
    result: 'success',
  });

  return reply.send({ revoked: revoked });
}
