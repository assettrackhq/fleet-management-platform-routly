import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { problemResponse } from '../../lib/openapi/problem.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  cancelCommand,
  commandSenderFor,
  configuredCommandProviders,
} from '../../services/deviceCommands/index.js';
import { assertVehicle } from '../../services/vehicles/access.js';
import { findCommandVehicle, listVehicleCommands } from '../../services/vehicles/commands.js';
import { notFound } from '../../utils/httpErrors.js';
import {
  ADMIN_ONLY,
  cancelParams,
  commandBody,
  commandParams,
  historyQuery,
  presentCommand,
} from './commands.schemas.js';
import { SEND_DESCRIPTION, sendVehicleCommand } from './commands.send.js';
import {
  cancelCommandResponses,
  commandCapabilitiesResponses,
  sendCommandResponses,
  vehicleCommandsResponses,
} from './responses.js';

/**
 * Telling a tracker to do something.
 *
 * Two gates, and they are not the same gate. The role decides who may ask —
 * cutting an engine, rebooting a device and sending raw text to a tracker are
 * admin work, because each of them can take a vehicle off the road. The
 * vehicle's own state decides whether the immobiliser goes out at all, and
 * that check lives in the service where nothing can route around it.
 *
 * A machine credential passes a third gate, its scopes: `commands` for any
 * command, `commands:control` for one that changes what the vehicle does, and
 * an `Idempotency-Key` on those so a retry cannot send a second engine cut.
 *
 * Every command is audited whether it succeeded or not. The failures are the
 * interesting ones.
 */

export default async function vehicleCommandRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  /**
   * What this deployment can actually send, and to which gateways.
   *
   * The screen asks before it draws the buttons. Offering an engine cut that
   * answers 400 because nobody set TRACCAR_URL is worse than not offering it.
   */
  fastify.get(
    '/v1/commands/capabilities',
    {
      schema: {
        operationId: 'getVehicleCommandCapabilities',
        summary: 'Which device commands this deployment can send',
        description:
          'The configured command gateways and the command types each can carry, plus the ' +
          'types only an ADMIN may send. Needs the `read` scope for an API credential. Sending ' +
          'still requires the scopes and role described on sendVehicleCommand.',
        tags: ['vehicles'],
        response: commandCapabilitiesResponses.response,
      },
      config: { responseSchemas: commandCapabilitiesResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const providers = configuredCommandProviders().map((id) => ({
        provider: id,
        supports: commandSenderFor(id)?.supports ?? [],
      }));
      return reply.send({ data: providers, adminOnly: ADMIN_ONLY });
    }
  );

  fastify.get(
    '/v1/vehicles/:id/commands',
    {
      schema: {
        ...requestSchemas({ params: commandParams, query: historyQuery }),
        operationId: 'listVehicleCommands',
        summary: 'Commands sent to this vehicle',
        description:
          'The most recent commands sent to this vehicle, newest first, with their delivery ' +
          'status. Any role that can see the vehicle; `read` scope for an API credential.',
        tags: ['vehicles'],
        response: vehicleCommandsResponses.response,
      },
      config: { responseSchemas: vehicleCommandsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = commandParams.parse(request.params);
      const { limit } = historyQuery.parse(request.query);
      await assertVehicle(fastify, request, organizationId, id);

      const commands = await listVehicleCommands(fastify, organizationId, id, limit);
      return reply.send({ data: commands.map(presentCommand) });
    }
  );

  fastify.post(
    '/v1/vehicles/:id/commands',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: commandParams, body: commandBody }),
        operationId: 'sendVehicleCommand',
        summary: 'Send a command to a vehicle’s tracker',
        description: SEND_DESCRIPTION,
        tags: ['vehicles'],
        response: { ...sendCommandResponses.response, 503: problemResponse('503') },
      },
      config: { responseSchemas: sendCommandResponses.check },
    },
    (request: FastifyRequest, reply: FastifyReply) => sendVehicleCommand(fastify, request, reply)
  );

  fastify.delete(
    '/v1/commands/:commandId',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: cancelParams }),
        operationId: 'cancelDeviceCommand',
        summary: 'Withdraw a queued command',
        description:
          'Cancels a command the gateway still holds for an offline tracker. A command that has ' +
          'already been executed, failed or expired is history and answers 409.',
        tags: ['vehicles'],
        response: { ...cancelCommandResponses.response, 409: problemResponse('409') },
      },
      config: { responseSchemas: cancelCommandResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { commandId } = cancelParams.parse(request.params);
      const owned = await findCommandVehicle(fastify, organizationId, commandId);
      if (!owned) notFound('Command not found');
      await assertVehicle(fastify, request, organizationId, owned.vehicleId);
      const outcome = await cancelCommand(fastify, organizationId, commandId);
      if (!outcome) notFound('Command not found');
      if (!outcome.ok) {
        return reply
          .status(409)
          .send({ title: 'Command not cancelled', detail: outcome.reason, status: 409 });
      }
      return reply.send(presentCommand(outcome.command));
    }
  );
}
