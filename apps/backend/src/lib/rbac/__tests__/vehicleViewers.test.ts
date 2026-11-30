import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { viewersByVehicle } from '../vehicleViewers.js';

const USERS = [
  { id: 'admin-x', role: 'ADMIN', organizationId: 'x' },
  { id: 'user-x', role: 'USER', organizationId: 'x' },
  { id: 'granted-x', role: 'USER', organizationId: 'x' },
  { id: 'admin-y', role: 'ADMIN', organizationId: 'y' },
  { id: 'user-y', role: 'USER', organizationId: 'y' },
];

const fastify = {
  prisma: {
    user: { findMany: async () => USERS },
    userVehicleGrant: {
      findMany: async () => [{ userId: 'granted-x', vehicleId: 'vx' }],
    },
    userGroupGrant: { findMany: async () => [] },
    group: { findMany: async () => [] },
    vehicle: { findMany: async () => [] },
  },
} as unknown as FastifyInstance;

const crossed = [
  { plan: { organizationId: 'x', vehicleId: 'vx', Vehicle: { groupId: null } } },
  { plan: { organizationId: 'y', vehicleId: 'vy', Vehicle: { groupId: null } } },
];

describe('viewersByVehicle across two organisations', () => {
  it('an ADMIN sees only their own organisation’s vehicle', async () => {
    const viewers = await viewersByVehicle(fastify, crossed);
    expect([...(viewers.get('vx') ?? [])].sort()).toEqual(['admin-x', 'granted-x']);
    expect([...(viewers.get('vy') ?? [])]).toEqual(['admin-y']);
  });

  it('a grant-less USER sees nothing, in either organisation', async () => {
    const viewers = await viewersByVehicle(fastify, crossed);
    expect(viewers.get('vx')?.has('user-x')).toBe(false);
    expect(viewers.get('vy')?.has('user-y')).toBe(false);
  });
});
