/**
 * The partner sync writes a pool in a few statements (#496): a re-sync updates
 * in place, a tracker a customer registered first is adopted rather than
 * duplicated, and what the registry has forgotten is kept.
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';
import { upsertChannels, upsertDevices } from '../../services/partners/syncWrite.js';
import type { FlespiDevice } from '../../services/telemetry-providers/flespi/registry.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let prisma: PrismaClient;
let partnerId: string;
let orgId: string | undefined;
const tag = randomUUID().slice(0, 8);

const device = (n: number, extra: Partial<FlespiDevice> = {}): FlespiDevice => ({
  providerDeviceId: `${tag}-p${n}`,
  providerChannelId: `${tag}-c1`,
  name: `Box ${n}`,
  ident: `${tag}${n}`,
  deviceTypeName: 'FMB',
  phone: null,
  configuration: { ident: `${tag}${n}` },
  ...extra,
});

describeIntegration('Partner sync writes', () => {
  beforeAll(async () => {
    prisma = createPrismaClient();
    partnerId = (await prisma.partner.create({ data: { name: 'Sync', slug: `sync-${tag}` } })).id;
  });

  afterAll(async () => {
    await prisma.partner.delete({ where: { id: partnerId } });
    if (orgId) await prisma.organization.delete({ where: { id: orgId } });
    await prisma.$disconnect();
  });

  it('upserts channels in one pass, last duplicate wins, and reactivates', async () => {
    const now = new Date();
    const first = await upsertChannels(
      prisma,
      partnerId,
      [
        { providerChannelId: `${tag}-c1`, name: 'old', protocolName: null },
        { providerChannelId: `${tag}-c1`, name: 'one', protocolName: 'mqtt' },
        { providerChannelId: `${tag}-c2`, name: 'two', protocolName: null },
      ],
      now
    );
    expect(first.size).toBe(2);

    await prisma.partnerChannel.updateMany({ where: { partnerId }, data: { isActive: false } });
    const again = await upsertChannels(
      prisma,
      partnerId,
      [{ providerChannelId: `${tag}-c1`, name: 'renamed', protocolName: 'mqtt' }],
      now
    );
    expect(again.get(`${tag}-c1`)).toBe(first.get(`${tag}-c1`));
    const row = await prisma.partnerChannel.findUniqueOrThrow({
      where: { id: first.get(`${tag}-c1`)! },
    });
    expect(row).toMatchObject({ name: 'renamed', isActive: true });
  });

  it('creates, then updates in place, then adopts a hand-registered tracker', async () => {
    const now = new Date();
    const channels = await upsertChannels(
      prisma,
      partnerId,
      [{ providerChannelId: `${tag}-c1`, name: 'one', protocolName: null }],
      now
    );
    const org = await prisma.organization.create({ data: { name: 'Hand', slug: `hand-${tag}` } });
    orgId = org.id;
    const handMade = await prisma.device.create({
      data: { organizationId: org.id, ident: `${tag}3` },
    });

    await upsertDevices(prisma, partnerId, [device(1), device(2)], channels, new Map(), now);
    expect(await prisma.device.count({ where: { partnerId } })).toBe(2);

    // Re-sync: renamed, ident and configuration forgotten by the registry.
    await upsertDevices(
      prisma,
      partnerId,
      [device(1, { name: 'Renamed', ident: null, configuration: null }), device(2)],
      channels,
      new Map(),
      now
    );
    const kept = await prisma.device.findUniqueOrThrow({
      where: { partnerId_providerDeviceId: { partnerId, providerDeviceId: `${tag}-p1` } },
    });
    expect(kept).toMatchObject({ name: 'Renamed', ident: `${tag}1` });
    expect(kept.configuration).toEqual({ ident: `${tag}1` });
    expect(await prisma.device.count({ where: { partnerId } })).toBe(2);

    // The pool now carries the ident a customer registered first.
    await upsertDevices(
      prisma,
      partnerId,
      [device(3), device(3, { name: 'Box 3 again' })],
      channels,
      new Map([[`${tag}3`, handMade.id]]),
      now
    );
    const adopted = await prisma.device.findUniqueOrThrow({ where: { id: handMade.id } });
    expect(adopted).toMatchObject({
      partnerId,
      providerDeviceId: `${tag}-p3`,
      name: 'Box 3 again',
    });
    expect(await prisma.device.count({ where: { ident: `${tag}3` } })).toBe(1);
  });
});
