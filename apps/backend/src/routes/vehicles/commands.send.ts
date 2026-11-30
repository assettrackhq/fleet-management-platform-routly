import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { assertCommandScopes } from '../../lib/rbac/apiScopes.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { dispatchCommand } from '../../services/deviceCommands/index.js';
import { assertVehicle } from '../../services/vehicles/access.js';
import { forbidden } from '../../utils/httpErrors.js';
import {
  ADMIN_ONLY,
  commandBody,
  commandParams,
  commandPayload,
  presentCommand,
} from './commands.schemas.js';

export const SEND_DESCRIPTION = [
  'Queues a command for the vehicle’s tracker and returns it with status 202.',
  '',
  'Role: MANAGER or above; ENGINE_STOP, REBOOT and CUSTOM need ADMIN.',
  '',
  'Scopes (API keys and OAuth tokens): `write` and `commands` for any command;',
  'control commands (ENGINE_STOP, ENGINE_RESUME, OUTPUT_ON, OUTPUT_OFF, REBOOT, CUSTOM)',
  'need `commands:control` and an `Idempotency-Key` header, or the request is refused',
  'with 400 — retrying a timed-out engine cut must never send a second one. While',
  'the store behind Idempotency-Key is unavailable they are refused with 503 instead',
  'of running unprotected; retry with the same key.',
  '',
  'Safety: ENGINE_STOP is refused with 409 unless the last position is under five',
  'minutes old and the vehicle reports at most 5 km/h. No position, or no telemetry',
  'binding, is also a refusal. Every attempt is audited, refusals included.',
].join('\n');

export async function sendVehicleCommand(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const { id } = commandParams.parse(request.params);
  const body = commandBody.parse(request.body);
  // Before the vehicle lookup: a key without the scope learns nothing, not
  // even whether the vehicle exists.
  assertCommandScopes(request, body.type);
  await assertVehicle(fastify, request, organizationId, id);

  const role = request.role;
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
  if (ADMIN_ONLY.includes(body.type) && !isAdmin) {
    forbidden(`${body.type} may only be sent by an administrator`);
  }

  const payload = commandPayload(body);

  const outcome = await dispatchCommand(fastify, {
    organizationId,
    vehicleId: id,
    type: body.type,
    payload,
    requestedById: request.userId ?? null,
    ttlSeconds: body.ttlSeconds,
  });

  auditLog(fastify, {
    action: AuditAction.DEVICE_COMMAND_SENT,
    actor: buildAuditActor(request),
    target: { type: 'vehicle', id },
    result: outcome.ok ? 'success' : 'failure',
    reason: outcome.ok ? undefined : outcome.reason,
    commandType: body.type,
    commandId: outcome.command?.id,
  });

  if (!outcome.ok) {
    return reply
      .status(outcome.status)
      .send({ title: 'Command not sent', detail: outcome.reason, status: outcome.status });
  }

  return reply.status(202).send(presentCommand(outcome.command));
}
