import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { scopedVehicles } from '../drivingRows.js';
import type { ReportConfig } from '../types.js';

const GROUPS = [
  { id: 'region', parentId: null },
  { id: 'depot', parentId: 'region' },
  { id: 'elsewhere', parentId: null },
];
const VEHICLES = [
  { id: 'v-region', groupId: 'region', organizationId: 'org' },
  { id: 'v-depot', groupId: 'depot', organizationId: 'org' },
  { id: 'v-else', groupId: 'elsewhere', organizationId: 'org' },
  { id: 'v-foreign', groupId: 'depot', organizationId: 'other' },
];

const inList = (clause: unknown, value: unknown) =>
  clause === undefined || ((clause as { in: unknown[] }).in ?? []).includes(value);

const prisma = {
  group: {
    findMany: async ({ where }: { where: { parentId: { in: string[] } } }) =>
      GROUPS.filter((g) => g.parentId && where.parentId.in.includes(g.parentId)),
  },
  vehicle: {
    findMany: async ({ where }: { where: Record<string, unknown> }) =>
      VEHICLES.filter(
        (v) =>
          (!where.organizationId || where.organizationId === v.organizationId) &&
          inList(where.id, v.id) &&
          inList(where.groupId, v.groupId)
      ).map((v) => ({ ...v, name: v.id, plateNumber: v.id, group: null })),
  },
} as unknown as PrismaClient;

const config = (extra: Partial<ReportConfig>) =>
  ({ organizationId: 'org', ...extra }) as ReportConfig;

describe('scopedVehicles', () => {
  it('a group brings the vehicles of its child groups', async () => {
    const scoped = await scopedVehicles(prisma, config({ groupIds: ['region'] }));
    expect([...scoped.keys()].sort()).toEqual(['v-depot', 'v-region']);
  });

  it('a group and a vehicle outside it intersect to nothing', async () => {
    const scoped = await scopedVehicles(
      prisma,
      config({ groupIds: ['region'], vehicleIds: ['v-else'] })
    );
    expect(scoped.size).toBe(0);
  });

  it("another organisation's vehicle id yields nothing", async () => {
    const scoped = await scopedVehicles(prisma, config({ vehicleIds: ['v-foreign'] }));
    expect(scoped.size).toBe(0);
  });

  it('names nothing: the whole organisation', async () => {
    expect((await scopedVehicles(prisma, config({}))).size).toBe(3);
  });
});
