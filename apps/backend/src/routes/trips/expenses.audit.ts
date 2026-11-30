import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  type AuditAction,
  type AuditLog,
  auditLog,
  buildAuditActor,
} from '../../lib/logger/audit.js';
import { toMoneyNumber } from '../../lib/money.js';

interface AuditedExpense {
  type: string;
  amount: Parameters<typeof toMoneyNumber>[0];
  currency: string;
}

/** An expense change, filed against its trip so the trip's timeline shows it. */
export function auditExpense(
  fastify: FastifyInstance,
  request: FastifyRequest,
  action: AuditAction,
  tripId: string,
  expense: AuditedExpense,
  changes?: AuditLog['changes']
): void {
  auditLog(fastify, {
    action,
    actor: buildAuditActor(request),
    target: {
      type: 'trip',
      id: tripId,
      name: `${expense.type} ${toMoneyNumber(expense.amount)} ${expense.currency}`,
    },
    changes,
    result: 'success',
  });
}
