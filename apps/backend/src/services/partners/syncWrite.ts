import { randomUUID } from 'node:crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { FlespiChannel, FlespiDevice } from '../telemetry-providers/flespi/registry.js';

/** The last entry wins, so one statement never touches a row twice. */
function lastByKey<T>(rows: T[], key: (row: T) => string): T[] {
  return [...new Map(rows.map((row) => [key(row), row])).values()];
}

/**
 * Writes every channel in one statement and returns provider id → row id.
 * Reactivates a channel the provider shows again.
 */
export async function upsertChannels(
  prisma: PrismaClient,
  partnerId: string,
  channels: FlespiChannel[],
  now: Date
): Promise<Map<string, string>> {
  const rows = lastByKey(channels, (channel) => channel.providerChannelId);
  if (rows.length === 0) return new Map();
  const written = await prisma.$queryRaw<Array<{ id: string; provider_channel_id: string }>>(
    Prisma.sql`
      INSERT INTO "partner_channel"
        ("id", "partner_id", "provider_channel_id", "name", "protocol_name", "is_active", "synced_at")
      SELECT i, ${partnerId}::uuid, p, n, pr, true, ${now}
      FROM unnest(
        ${rows.map(() => randomUUID())}::uuid[],
        ${rows.map((row) => row.providerChannelId)}::text[],
        ${rows.map((row) => row.name)}::text[],
        ${rows.map((row) => row.protocolName)}::text[]
      ) AS t(i, p, n, pr)
      ON CONFLICT ("partner_id", "provider_channel_id") DO UPDATE SET
        "name" = EXCLUDED."name",
        "protocol_name" = EXCLUDED."protocol_name",
        "is_active" = true,
        "synced_at" = EXCLUDED."synced_at"
      RETURNING "id", "provider_channel_id"
    `
  );
  return new Map(written.map((row) => [row.provider_channel_id, row.id]));
}

/**
 * Writes the pool's devices in two statements: the ones that adopt a tracker a
 * customer had already registered (update by id), and the rest (upsert on the
 * provider's id).
 *
 * A null configuration, like a null ident on the upsert path, keeps what the
 * row has: a registry that has forgotten a value must not erase it.
 */
export async function upsertDevices(
  prisma: PrismaClient,
  partnerId: string,
  devices: FlespiDevice[],
  channelIdByProviderId: Map<string, string>,
  adoptable: Map<string, string>,
  now: Date
): Promise<void> {
  const unique = lastByKey(devices, (device) => device.providerDeviceId);
  const adopted = new Set<string>();
  const adopting: Array<{ id: string; device: FlespiDevice }> = [];
  const creating: FlespiDevice[] = [];
  for (const device of unique) {
    const id = device.ident ? adoptable.get(device.ident) : undefined;
    // Two registry rows can share an ident; the second falls back to an upsert.
    if (id && !adopted.has(id)) {
      adopted.add(id);
      adopting.push({ id, device });
    } else {
      creating.push(device);
    }
  }
  const channelOf = (device: FlespiDevice) =>
    (device.providerChannelId && channelIdByProviderId.get(device.providerChannelId)) || null;
  const configurationOf = (device: FlespiDevice) =>
    device.configuration ? JSON.stringify(device.configuration) : null;

  if (adopting.length > 0) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "device" AS d SET
        "partner_id" = ${partnerId}::uuid,
        "provider_device_id" = t.pd,
        "channel_id" = t.ch,
        "name" = t.n,
        "device_type_name" = t.dt,
        "phone" = t.ph,
        "configuration" = COALESCE(t.cfg::jsonb, d."configuration"),
        "synced_at" = ${now},
        "updated_at" = ${now}
      FROM unnest(
        ${adopting.map((a) => a.id)}::uuid[],
        ${adopting.map((a) => a.device.providerDeviceId)}::text[],
        ${adopting.map((a) => channelOf(a.device))}::uuid[],
        ${adopting.map((a) => a.device.name)}::text[],
        ${adopting.map((a) => a.device.deviceTypeName)}::text[],
        ${adopting.map((a) => a.device.phone)}::text[],
        ${adopting.map((a) => configurationOf(a.device))}::text[]
      ) AS t(id, pd, ch, n, dt, ph, cfg)
      WHERE d."id" = t.id
    `);
  }

  if (creating.length > 0) {
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "device"
        ("id", "partner_id", "provider_device_id", "ident", "channel_id", "name",
         "device_type_name", "phone", "configuration", "synced_at", "updated_at")
      SELECT i, ${partnerId}::uuid, pd, id2, ch, n, dt, ph, cfg::jsonb, ${now}, ${now}
      FROM unnest(
        ${creating.map(() => randomUUID())}::uuid[],
        ${creating.map((d) => d.providerDeviceId)}::text[],
        ${creating.map((d) => d.ident)}::text[],
        ${creating.map(channelOf)}::uuid[],
        ${creating.map((d) => d.name)}::text[],
        ${creating.map((d) => d.deviceTypeName)}::text[],
        ${creating.map((d) => d.phone)}::text[],
        ${creating.map(configurationOf)}::text[]
      ) AS t(i, pd, id2, ch, n, dt, ph, cfg)
      ON CONFLICT ("partner_id", "provider_device_id") DO UPDATE SET
        "ident" = COALESCE(EXCLUDED."ident", "device"."ident"),
        "channel_id" = EXCLUDED."channel_id",
        "name" = EXCLUDED."name",
        "device_type_name" = EXCLUDED."device_type_name",
        "phone" = EXCLUDED."phone",
        "configuration" = COALESCE(EXCLUDED."configuration", "device"."configuration"),
        "synced_at" = EXCLUDED."synced_at",
        "updated_at" = EXCLUDED."updated_at"
    `);
  }
}
