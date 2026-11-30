import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, diffSentFields } from '../../lib/logger/audit.js';
import { toMoneyNumber } from '../../lib/money.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  createTripExpense,
  deleteTripExpense,
  findTripExpense,
  updateTripExpense,
} from '../../services/trips/expenses.js';
import { findTripInOrganization } from '../../services/trips/lookup.js';
import { notFound } from '../../utils/httpErrors.js';
import { auditExpense } from './expenses.audit.js';
import { tripExpenseCreateResponses, tripExpenseUpdateResponses } from './responses.js';

import {
  createExpenseSchema,
  expenseIdParam,
  tripIdParam,
  updateExpenseSchema,
} from './schemas.js';

/** Re-exported so `__tests__/trips.validation.test.ts` checks this one, not a copy. */
export { createExpenseSchema };

/**
 * Trip Expenses API routes
 */
export default async function expenseRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/trips/:id/expenses - Add expense to trip
   */
  fastify.post(
    '/v1/trips/:id/expenses',
    {
      schema: {
        ...requestSchemas({ body: createExpenseSchema }),
        ...requestSchemas({ params: tripIdParam }),
        operationId: 'createTripExpense',
        summary: 'Add an expense to a trip',
        description:
          'Adds an expense (toll, parking, fuel, meal or other) to a trip and returns it. The expense amount counts toward the trip `totalExpenses` and the CSV export. Responds 404 if the trip is not accessible to the caller.',
        tags: ['trips'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: tripExpenseCreateResponses.response,
      },
      config: { responseSchemas: tripExpenseCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = tripIdParam.parse(request.params);
      const data = createExpenseSchema.parse(request.body);
      const organizationId = requireOrganizationId(request);

      // Tenant scope: the trip must belong to the caller's org (via its vehicle).
      const trip = await findTripInOrganization(fastify.prisma, id, organizationId);
      if (!trip) {
        notFound('Trip not found');
      }

      // RBAC: grant-restricted USERs may only mutate trips for accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, trip.vehicleId))) {
        notFound('Trip not found');
      }

      const expense = await createTripExpense(fastify.prisma, id, data);

      auditExpense(fastify, request, AuditAction.TRIP_EXPENSE_CREATED, id, expense);

      // `amount` is a Decimal on the way out, and a Decimal serialises as a
      // string; the clients have always been handed a number.
      return reply.code(201).send({ ...expense, amount: toMoneyNumber(expense.amount) });
    }
  );

  /**
   * PATCH /v1/trips/:id/expenses/:expenseId - Update expense
   */
  fastify.patch(
    '/v1/trips/:id/expenses/:expenseId',
    {
      schema: {
        ...requestSchemas({ body: updateExpenseSchema }),
        ...requestSchemas({ params: expenseIdParam }),
        operationId: 'updateTripExpense',
        summary: 'Update a trip expense',
        description:
          'Changes the fields sent of one expense of a trip and returns the updated expense. Responds 404 if the trip or expense is not accessible or does not exist.',
        tags: ['trips'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' }, expenseId: { type: 'string' } },
          required: ['id', 'expenseId'],
        },
        response: tripExpenseUpdateResponses.response,
      },
      config: { responseSchemas: tripExpenseUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id, expenseId } = expenseIdParam.parse(request.params);
      const data = updateExpenseSchema.parse(request.body);
      const organizationId = requireOrganizationId(request);

      // Tenant + RBAC scope: the trip must belong to the caller's org and be
      // accessible before its expenses can be mutated.
      const trip = await findTripInOrganization(fastify.prisma, id, organizationId);
      if (!trip || !(await canAccessVehicle(fastify, request, trip.vehicleId))) {
        notFound('Expense not found');
      }

      // Check expense exists and belongs to trip
      const expense = await findTripExpense(fastify.prisma, id, expenseId);

      if (!expense) {
        notFound('Expense not found');
      }

      const updated = await updateTripExpense(fastify.prisma, expenseId, data);

      // A Decimal would reach `redactObject` as its internal fields; audit the number.
      const changes = diffSentFields(
        { ...expense, amount: toMoneyNumber(expense.amount) } as Record<string, unknown>,
        data as Record<string, unknown>
      );
      if (changes) {
        auditExpense(fastify, request, AuditAction.TRIP_EXPENSE_UPDATED, id, updated, changes);
      }

      return reply.send({ ...updated, amount: toMoneyNumber(updated.amount) });
    }
  );

  /**
   * DELETE /v1/trips/:id/expenses/:expenseId - Delete expense
   */
  fastify.delete(
    '/v1/trips/:id/expenses/:expenseId',
    {
      schema: {
        ...requestSchemas({ params: expenseIdParam }),
        operationId: 'deleteTripExpense',
        summary: 'Delete a trip expense',
        description:
          'Permanently deletes one expense of a trip (hard delete, not recoverable). Returns 204 with no body; responds 404 if the trip or expense is not accessible or does not exist.',
        tags: ['trips'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' }, expenseId: { type: 'string' } },
          required: ['id', 'expenseId'],
        },
        response: { 204: { description: 'Expense deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id, expenseId } = expenseIdParam.parse(request.params);
      const organizationId = requireOrganizationId(request);

      // Tenant + RBAC scope: the trip must belong to the caller's org and be
      // accessible before its expenses can be mutated.
      const trip = await findTripInOrganization(fastify.prisma, id, organizationId);
      if (!trip || !(await canAccessVehicle(fastify, request, trip.vehicleId))) {
        notFound('Expense not found');
      }

      // Check expense exists and belongs to trip
      const expense = await findTripExpense(fastify.prisma, id, expenseId);

      if (!expense) {
        notFound('Expense not found');
      }

      await deleteTripExpense(fastify.prisma, expenseId);
      auditExpense(fastify, request, AuditAction.TRIP_EXPENSE_DELETED, id, expense);

      return reply.code(204).send();
    }
  );
}
