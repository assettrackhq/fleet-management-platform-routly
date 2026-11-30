import type { FastifyInstance } from 'fastify';
import { vi } from 'vitest';
import { preferenceRows } from '../../../test/preferenceRows.js';

/**
 * A reminder is worth sending once.
 *
 * The whole reason `lastNotifiedStatus` exists is that this runs on a timer: a
 * truck that is overdue on Monday is still overdue on Tuesday, and a fleet that
 * gets the same line every morning stops reading any of them. So what is being
 * pinned here is the suppression, and the one crossing that does deserve a
 * second line — due-soon becoming overdue.
 */

export const KM = 1000;

export interface PlanRow {
  id: string;
  organizationId: string;
  vehicleId: string;
  name: string;
  intervalMeters: number | null;
  intervalSeconds: number | null;
  intervalDays: number | null;
  leadMeters: number | null;
  leadSeconds: number | null;
  leadDays: number | null;
  lastServiceAt: Date | null;
  lastServiceMeters: number | null;
  lastServiceSeconds: number | null;
  lastNotifiedStatus: string | null;
  createdAt: Date;
  Vehicle: { id: string; name: string; plateNumber: string; archivedAt: Date | null };
}

export function plan(over: Partial<PlanRow> = {}): PlanRow {
  return {
    id: 'plan_1',
    organizationId: 'org_1',
    vehicleId: 'veh_1',
    name: 'Oil change',
    intervalMeters: 10_000 * KM,
    intervalSeconds: null,
    intervalDays: null,
    leadMeters: null,
    leadSeconds: null,
    leadDays: null,
    lastServiceAt: null,
    lastServiceMeters: 0,
    lastServiceSeconds: null,
    lastNotifiedStatus: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    Vehicle: { id: 'veh_1', name: 'Truck 12', plateNumber: 'WX 1234', archivedAt: null },
    ...over,
  };
}

export function harness(
  plans: PlanRow[],
  odometerMeters: number,
  prefs: Record<string, boolean> | null,
  access: {
    users?: Array<{
      id: string;
      role: string;
      email?: string;
      organizationId?: string;
      notificationPreferences?: ReturnType<typeof preferenceRows>;
    }>;
    vehicleGrants?: Array<{ userId: string; vehicleId: string }>;
    groupGrants?: Array<{ userId: string; groupId: string }>;
    /** Inbox rows a previous run already wrote, by `eventId`. */
    told?: string[];
    /** No accumulator row at all: the vehicle never reported. */
    noReading?: boolean;
  } = {}
) {
  const createMany = vi.fn(async () => ({ count: 0 }));
  const update = vi.fn(() => ({}));
  const updateMany = vi.fn(async () => ({ count: 1 }));
  // The origin snapshot: ids, then values; every guard holds.
  const queryRaw = vi.fn(async ({ values }: { values: [string[], number[]] }) =>
    values[0].map((id) => ({ id }))
  );
  const users = access.users ?? [
    {
      id: 'usr_1',
      role: 'ADMIN',
      email: 'fleet@example.com',
      organizationId: 'org_1',
      notificationPreferences: preferenceRows(prefs),
    },
  ];
  const fastify = {
    log: { warn: vi.fn() },
    prisma: {
      maintenancePlan: { findMany: async () => plans, update, updateMany },
      vehicleAccumulator: {
        findMany: async () =>
          access.noReading
            ? []
            : [{ vehicleId: 'veh_1', kind: 'ODOMETER', raw: odometerMeters, offset: 0 }],
      },
      user: { findMany: async () => users },
      userVehicleGrant: { findMany: async () => access.vehicleGrants ?? [] },
      userGroupGrant: { findMany: async () => access.groupGrants ?? [] },
      group: { findMany: async () => [] },
      vehicle: { findMany: async () => [] },
      alertRule: { findMany: async () => [] },
      notification: {
        createMany,
        findMany: async () => (access.told ?? []).map((eventId) => ({ eventId })),
      },
      $queryRaw: queryRaw,
      $transaction: async (ops: unknown[]) => Promise.all(ops),
    },
  } as unknown as FastifyInstance;
  return { fastify, createMany, update, updateMany, queryRaw };
}
