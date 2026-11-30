import type { DeviceCommand, DeviceCommandType, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { CommandError } from '../telemetry-providers/commands.js';
import { checkCommandSafety } from './safety.js';
import { commandSenderFor } from './senders.js';
import { DEFAULT_COMMAND_TTL_SECONDS } from './ttl.js';

/**
 * Sending a command, and writing down that it was sent.
 *
 * The row is written before the gateway is called, not after. A command that
 * was dispatched and then lost to a crash must still be answerable for —
 * "nothing in the log" is the wrong answer to "who stopped that truck", and a
 * PENDING row that never moved is at least a question somebody can ask.
 */

export interface DispatchInput {
  organizationId: string;
  vehicleId: string;
  type: DeviceCommandType;
  payload: Record<string, unknown>;
  requestedById: string | null;
  /** How long the gateway may hold it for an offline device. */
  ttlSeconds?: number;
}

export type DispatchOutcome =
  | { ok: true; command: DeviceCommand }
  | { ok: false; status: number; reason: string; command?: DeviceCommand };

export async function dispatchCommand(
  fastify: FastifyInstance,
  input: DispatchInput
): Promise<DispatchOutcome> {
  const vehicle = await fastify.prisma.vehicle
    .findFirst({
      where: { id: input.vehicleId, organizationId: input.organizationId },
      select: { ...currentDeviceOf(deviceIdentitySelect.select), id: true, archivedAt: true },
    })
    .then((row) => (row ? withDeviceIdentity(row) : null));
  if (!vehicle) return { ok: false, status: 404, reason: 'Vehicle not found' };

  const provider = vehicle.provider;
  if (!provider) {
    return { ok: false, status: 400, reason: 'This vehicle is not bound to a telemetry provider' };
  }

  const sender = commandSenderFor(provider);
  if (!sender) {
    return {
      ok: false,
      status: 400,
      reason: `Commands are not configured for ${provider}. See docs/deployment.md for the credentials it needs.`,
    };
  }

  if (!sender.supports.includes(input.type)) {
    return { ok: false, status: 400, reason: `${provider} cannot carry ${input.type}` };
  }

  const safety = await checkCommandSafety(fastify, input.type, vehicle.ident);
  if (!safety.isAllowed) {
    // 409 rather than 403: the request is allowed, the vehicle's state is what
    // refuses it, and it may well succeed in a minute.
    return { ok: false, status: 409, reason: safety.reason ?? 'Refused for safety' };
  }

  const ttlSeconds = input.ttlSeconds ?? DEFAULT_COMMAND_TTL_SECONDS;
  const command = await fastify.prisma.deviceCommand.create({
    data: {
      organizationId: input.organizationId,
      vehicleId: vehicle.id,
      type: input.type,
      payload: input.payload as Prisma.InputJsonValue,
      provider,
      requestedById: input.requestedById,
      ttlSeconds,
    },
  });

  try {
    const result = await sender.send({
      type: input.type,
      target: { providerDeviceId: vehicle.providerDeviceId, ident: vehicle.ident },
      payload: input.payload,
      ttlSeconds,
    });

    const sentAt = new Date();
    const sent = await fastify.prisma.deviceCommand.update({
      where: { id: command.id },
      data: {
        status: 'SENT',
        sentAt,
        expiresAt: new Date(sentAt.getTime() + ttlSeconds * 1000),
        providerRef: result.providerRef,
      },
    });
    return { ok: true, command: sent };
  } catch (error) {
    const reason =
      error instanceof CommandError
        ? error.message
        : error instanceof Error
          ? error.message
          : 'The gateway refused the command';

    const failed = await fastify.prisma.deviceCommand.update({
      where: { id: command.id },
      data: { status: 'FAILED', error: reason.slice(0, 500) },
    });

    // 502: the fault is between us and the gateway, not in what was asked.
    return { ok: false, status: 502, reason, command: failed };
  }
}
