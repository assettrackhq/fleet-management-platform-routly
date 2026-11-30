import type { FastifyInstance } from 'fastify';
import { badRequest } from '../../utils/httpErrors.js';
import { listChannels, listDevices } from '../telemetry-providers/flespi/registry.js';
import { upsertChannels, upsertDevices } from './syncWrite.js';
import { resolveToken } from './tree.js';

/**
 * Pull a partner's channels and devices from the provider.
 *
 * The provider is the truth about what exists; this database is the truth about
 * who has it. So a sync writes the registry fields and never touches
 * `organizationId` or `allocatedAt` — an allocation is ours.
 */

export interface SyncResult {
  channels: number;
  devices: number;
  /** Free devices that have disappeared from the provider and were dropped. */
  removed: number;
  /** Whose token was used, when it was not this partner's own. */
  tokenOwnerId: string;
  isInherited: boolean;
}

export async function syncInventory(
  fastify: FastifyInstance,
  partnerId: string
): Promise<SyncResult> {
  const { token, ownerId, isInherited } = await resolveToken(fastify, partnerId);

  // The pool belongs to the token holder. Syncing one for a partner that only
  // inherits the token would make a second row for every physical device, and
  // both rows would look allocatable.
  if (isInherited) {
    const holder = await fastify.prisma.partner.findUnique({
      where: { id: ownerId },
      select: { name: true },
    });
    badRequest(
      `This partner sells on ${holder?.name ?? 'another partner'}’s token, so the pool lives there. Sync and allocate from that partner.`
    );
  }

  const [channels, devices] = await Promise.all([listChannels(token), listDevices(token)]);

  const now = new Date();
  const channelIdByProviderId = await upsertChannels(fastify.prisma, partnerId, channels, now);

  // A channel the token can no longer see is kept but marked dead: devices still
  // point at it, and the history of which channel a device arrived on is worth
  // more than a tidy table.
  await fastify.prisma.partnerChannel.updateMany({
    where: {
      partnerId,
      providerChannelId: { notIn: channels.map((channel) => channel.providerChannelId) },
    },
    data: { isActive: false, syncedAt: now },
  });

  // A customer may have registered a tracker by hand before the partner's sync
  // saw it. One device has one ident, so the pool row is that row, adopted.
  const adoptable = new Map(
    (
      await fastify.prisma.device.findMany({
        where: {
          partnerId: null,
          ident: { in: devices.flatMap((device) => device.ident ?? []) },
        },
        select: { id: true, ident: true },
      })
    ).flatMap((row) => (row.ident ? [[row.ident, row.id] as const] : []))
  );

  await upsertDevices(fastify.prisma, partnerId, devices, channelIdByProviderId, adoptable, now);

  const removed = await fastify.prisma.device.deleteMany({
    where: {
      partnerId,
      providerDeviceId: { notIn: devices.map((device) => device.providerDeviceId) },
      // An allocated device stays, even when the provider has lost it. The
      // customer is still looking at a vehicle, and a deleted pool row would
      // make the allocation unexplainable.
      organizationId: null,
    },
  });

  return {
    channels: channels.length,
    devices: devices.length,
    removed: removed.count,
    tokenOwnerId: ownerId,
    isInherited,
  };
}
