import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AuditAction } from './auditActions.js';
import { createLogger } from './factory.js';
import { redactObject } from './redact.js';

export { AuditAction } from './auditActions.js';

export interface AuditLog {
  action: AuditAction;
  actor: {
    userId: string;
    email?: string;
    ip: string;
    userAgent: string;
    /** Scopes the stored record; a tenant must only ever read its own history. */
    organizationId?: string;
    /** The person themselves, or a credential they issued. Absent means USER. */
    actorType?: 'USER' | 'API_KEY' | 'OAUTH_CLIENT';
    /** The key that made the call, when `actorType` is API_KEY. */
    apiKeyId?: string;
    /** The OAuth client the token belongs to, when `actorType` is OAUTH_CLIENT. */
    oauthClientId?: string;
  };
  target?: {
    type: string;
    id: string;
    name?: string;
  };
  changes?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
  result: 'success' | 'failure';
  reason?: string;
  [key: string]: unknown;
}

/**
 * The field-level diff between what a row held and what a mutation sent.
 *
 * Only keys present in `sent` are compared, so a PATCH touching one field
 * audits one field. Returns undefined when nothing actually changed — a
 * resubmitted form is not history. Prisma Decimals compare numerically
 * against plain numbers (`Decimal("12.5000")` and `12.5` are the same
 * rate), because otherwise every mileage-rate save audits a phantom edit.
 * That coercion is deliberately confined to a string against a number — the
 * only shape a Decimal takes here, since `normalize` renders it as a string
 * while the route's Zod sends a number. Two strings compare as strings:
 * `customerId` is an opaque reference into the operator's own invoicing
 * system, where `0042` and `42` are different customers.
 */
export function diffSentFields<T extends Record<string, unknown>>(
  before: T,
  sent: Partial<T>
): { before: Partial<T>; after: Partial<T> } | undefined {
  const normalize = (value: unknown): unknown => {
    if (value === undefined) return null;
    if (value instanceof Date) return value.toISOString();
    if (value !== null && typeof value === 'object' && 'toJSON' in value) {
      return (value as { toJSON(): unknown }).toJSON();
    }
    return value;
  };
  const asNumber = (value: unknown): number | null => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
      return Number(value);
    }
    return null;
  };
  /** A Decimal rendered as a string on one side, a number on the other. */
  const mixedNumeric = (a: unknown, b: unknown): boolean =>
    (typeof a === 'string' && typeof b === 'number') ||
    (typeof a === 'number' && typeof b === 'string');

  const beforeOut: Partial<T> = {};
  const afterOut: Partial<T> = {};
  let changed = false;
  for (const key of Object.keys(sent)) {
    const from = normalize(before[key]);
    const to = normalize(sent[key]);
    const fromNum = asNumber(from);
    const toNum = asNumber(to);
    const same =
      mixedNumeric(from, to) && fromNum !== null && toNum !== null
        ? fromNum === toNum
        : JSON.stringify(from) === JSON.stringify(to);
    if (!same) {
      changed = true;
      (beforeOut as Record<string, unknown>)[key] = before[key] ?? null;
      (afterOut as Record<string, unknown>)[key] = (sent[key] ?? null) as T[keyof T];
    }
  }
  return changed ? { before: beforeOut, after: afterOut } : undefined;
}

/**
 * Who did it, as the audit record wants them.
 *
 * This had been copied into four files verbatim — admin settings, admin
 * branding, vehicle CRUD and report generation — so a change to how the actor
 * is identified had four places to miss.
 */
export function buildAuditActor(request: FastifyRequest) {
  return {
    userId: request.userId ?? request.user?.sub ?? 'unknown',
    email: request.user?.email,
    ip: request.ip,
    userAgent: request.headers['user-agent'] || 'unknown',
    organizationId: request.organizationId,
    // `userId` stays the person who issued the credential, so "what did Anna
    // do" still finds it; these say whether she did it herself.
    actorType: request.actorType ?? (request.apiKeyId ? 'API_KEY' : 'USER'),
    apiKeyId: request.apiKeyId,
    oauthClientId: request.oauthClientId,
  } satisfies AuditLog['actor'];
}

/**
 * Record an audited action.
 *
 * It goes two places on purpose. The structured log keeps the full request
 * context, which is what you want when debugging; the `AuditLog` table keeps
 * the record, which is what a customer wants when they ask who changed a role
 * last quarter. Only the table can be filtered, paged and exported.
 *
 * The insert is deliberately not awaited and cannot fail the caller. An audit
 * write that rolls back a role change would be a worse failure than a missing
 * audit row, and the log line has already been written by then either way.
 */
export function auditLog(fastify: FastifyInstance, audit: AuditLog): void {
  const logger = createLogger(fastify.log);
  const redacted = redactObject(audit) as unknown as AuditLog;

  logger.info('Audit event', {
    category: 'audit',
    audit: redacted,
  });

  void persist(fastify, redacted).catch((error) => {
    fastify.log.warn({ err: error, action: audit.action }, 'Could not store audit record');
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function persist(fastify: FastifyInstance, audit: AuditLog): Promise<void> {
  if (!fastify.prisma) return;

  await fastify.prisma.auditLog.create({
    data: {
      organizationId: audit.actor.organizationId ?? null,
      action: audit.action,
      // `unknown` stands for no signed-in actor, and is not an id.
      actorId: UUID.test(audit.actor.userId) ? audit.actor.userId : null,
      actorType: audit.actor.actorType ?? 'USER',
      apiKeyId: audit.actor.apiKeyId ?? null,
      oauthClientId: audit.actor.oauthClientId ?? null,
      actorEmail: audit.actor.email ?? null,
      actorIp: audit.actor.ip,
      targetType: audit.target?.type ?? null,
      targetId: audit.target?.id ?? null,
      targetName: audit.target?.name ?? null,
      changes: (audit.changes ?? undefined) as never,
      result: audit.result,
      reason: audit.reason ?? null,
    },
  });
}
