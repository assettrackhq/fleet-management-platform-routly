import type { FastifyInstance, FastifyRequest } from 'fastify';
import { type AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';

/**
 * One audited change to an event type, shown on its timeline. A change to
 * one of its actions is audited under the type, since that is where the action
 * is edited and read.
 *
 * An organization admin's edit of a system type's display is audited under the
 * system row's id, so each organization's timeline carries its own changes.
 */
export function auditEventType(
  fastify: FastifyInstance,
  request: FastifyRequest,
  action:
    | AuditAction.EVENT_TYPE_CREATED
    | AuditAction.EVENT_TYPE_UPDATED
    | AuditAction.EVENT_TYPE_DELETED
    | AuditAction.EVENT_ACTION_CREATED
    | AuditAction.EVENT_ACTION_UPDATED
    | AuditAction.EVENT_ACTION_DELETED,
  row: { id: string; name: string },
  changes?: { before: Record<string, unknown>; after: Record<string, unknown> }
): void {
  auditLog(fastify, {
    action,
    actor: buildAuditActor(request),
    target: { type: 'event-type', id: row.id, name: row.name },
    changes,
    result: 'success',
  });
}
