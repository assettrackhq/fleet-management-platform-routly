import type { DeviceCommand, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import type { CommandCapable } from '../telemetry-providers/commands.js';
import { commandSenderFor } from './senders.js';

/**
 * What happens to a command after the gateway took it.
 *
 * `SENT` means queued, nothing more. The reconciler asks the gateway whether
 * the device ran it and moves the row to `EXECUTED` or `FAILED`; a row still
 * waiting past `expiresAt` is withdrawn from the queue and marked `EXPIRED`,
 * so a relay command never fires hours after the operator stopped caring.
 * A gateway that cannot report back (no `fetchOutcome`) leaves the row at
 * `SENT` until it expires.
 */

const BATCH = 100;

export interface ReconcileResult {
  executed: number;
  failed: number;
  expired: number;
}

type Target = Parameters<NonNullable<CommandCapable['fetchOutcome']>>[1];

async function targetOf(fastify: FastifyInstance, vehicleId: string): Promise<Target | null> {
  const vehicle = await fastify.prisma.vehicle
    .findUnique({
      where: { id: vehicleId },
      select: { ...currentDeviceOf(deviceIdentitySelect.select), id: true },
    })
    .then((row) => (row ? withDeviceIdentity(row) : null));
  return vehicle ? { providerDeviceId: vehicle.providerDeviceId, ident: vehicle.ident } : null;
}

export async function reconcileCommands(
  fastify: FastifyInstance,
  now = new Date()
): Promise<ReconcileResult> {
  const result: ReconcileResult = { executed: 0, failed: 0, expired: 0 };
  const open = await fastify.prisma.deviceCommand.findMany({
    where: { status: 'SENT' },
    orderBy: { sentAt: 'asc' },
    take: BATCH,
  });

  for (const command of open) {
    try {
      const outcome = await reconcileOne(fastify, command, now);
      if (outcome) result[outcome] += 1;
    } catch (error) {
      // One unreachable gateway must not stall the rest of the queue.
      fastify.log.warn({ err: error, commandId: command.id }, 'Command reconcile failed');
    }
  }
  return result;
}

async function reconcileOne(
  fastify: FastifyInstance,
  command: DeviceCommand,
  now: Date
): Promise<keyof ReconcileResult | null> {
  const sender = commandSenderFor(command.provider);
  const target = await targetOf(fastify, command.vehicleId);

  if (sender?.fetchOutcome && command.providerRef && target) {
    const outcome = await sender.fetchOutcome(command.providerRef, target);
    if (outcome.state === 'executed') {
      await settle(fastify, command, {
        status: 'EXECUTED',
        executedAt: outcome.at ?? now,
        response: outcome.response as Prisma.InputJsonValue,
      });
      return 'executed';
    }
    if (outcome.state === 'failed') {
      await settle(fastify, command, { status: 'FAILED', error: outcome.reason.slice(0, 500) });
      return 'failed';
    }
  }

  if (command.expiresAt && command.expiresAt <= now) {
    await withdraw(command, sender, target);
    await settle(fastify, command, { status: 'EXPIRED' });
    return 'expired';
  }
  return null;
}

/** Best effort: the gateway's own TTL expires it anyway. */
async function withdraw(
  command: DeviceCommand,
  sender: CommandCapable | null | undefined,
  target: Target | null
): Promise<void> {
  if (!sender?.cancel || !command.providerRef || !target) return;
  await sender.cancel(command.providerRef, target).catch(() => undefined);
}

/** Only moves a row still `SENT`, so a cancel racing the reconciler wins once. */
async function settle(
  fastify: FastifyInstance,
  command: DeviceCommand,
  data: Prisma.DeviceCommandUpdateManyMutationInput
): Promise<boolean> {
  const { count } = await fastify.prisma.deviceCommand.updateMany({
    where: { id: command.id, status: 'SENT' },
    data,
  });
  return count > 0;
}

export type CancelOutcome = { ok: true; command: DeviceCommand } | { ok: false; reason: string };

/** Withdraws a command still queued. Anything past `SENT` is history. */
export async function cancelCommand(
  fastify: FastifyInstance,
  organizationId: string,
  commandId: string
): Promise<CancelOutcome | null> {
  const command = await fastify.prisma.deviceCommand.findFirst({
    where: { id: commandId, organizationId },
  });
  if (!command) return null;
  if (command.status !== 'SENT') {
    return { ok: false, reason: `A ${command.status} command can no longer be cancelled` };
  }

  await withdraw(
    command,
    commandSenderFor(command.provider),
    await targetOf(fastify, command.vehicleId)
  );
  await settle(fastify, command, { status: 'CANCELLED' });
  const updated = await fastify.prisma.deviceCommand.findUniqueOrThrow({
    where: { id: command.id },
  });
  return { ok: true, command: updated };
}
