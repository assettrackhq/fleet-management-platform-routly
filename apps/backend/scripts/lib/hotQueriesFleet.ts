import type { FastifyInstance } from 'fastify';
import { recordSort } from '../../src/routes/maintenance/records.sort.js';
import { tripSort } from '../../src/routes/trips/listSort.js';
import { encodeSortCursor } from '../../src/services/keyset.js';
import { listRecordPage } from '../../src/services/maintenance/journal.js';
import { listTripPage } from '../../src/services/trips/list.js';
import { type HotQuery, page } from './hotQueryTypes.js';

export const FLEET_HOT_QUERIES: HotQuery[] = [
  {
    // services/vehicles/admin.ts + routes/vehicles
    name: 'vehicle list',
    run: (prisma, { organizationId }) =>
      Promise.all([
        prisma.vehicle.count({ where: { organizationId, archivedAt: null } }),
        prisma.vehicle.findMany({
          where: { organizationId, archivedAt: null },
          orderBy: { name: 'asc' },
          include: {
            group: true,
            driverAssignments: { where: { endedAt: null }, include: { Driver: true } },
            deviceAssignments: { where: { endedAt: null }, include: { device: true } },
          },
          ...page,
        }),
      ]),
  },
  {
    // services/vehicles/list/filters.ts: the list's search box
    name: 'vehicle search',
    run: (prisma, { organizationId }) =>
      prisma.vehicle.findMany({
        where: {
          organizationId,
          OR: [
            { name: { contains: 'veh-1', mode: 'insensitive' } },
            { plateNumber: { contains: 'veh-1', mode: 'insensitive' } },
          ],
        },
        orderBy: { name: 'asc' },
        ...page,
      }),
  },
  {
    // services/drivers/store.ts: the list's search box
    name: 'driver search',
    run: (prisma, { organizationId }) =>
      prisma.driver.findMany({
        where: {
          organizationId,
          OR: ['name', 'phone', 'email', 'licenseNumber', 'driverKey'].map((field) => ({
            [field]: { contains: 'an', mode: 'insensitive' },
          })),
        },
        orderBy: { name: 'asc' },
        ...page,
      }),
  },
  {
    // routes/trips/list.ts: newest first, the keyset read
    name: 'trip list',
    run: (prisma, { organizationId, from, to }) =>
      listTripPage(
        prisma,
        { organizationId, Vehicle: { organizationId }, begin: { gte: from, lte: to } },
        tripSort('startTime', 'desc'),
        { limit: 50 }
      ),
  },
  {
    // The same read from the middle of the window: its plan must match page 1.
    name: 'trip list, deep page',
    run: (prisma, { organizationId, from, to }) =>
      listTripPage(
        prisma,
        { organizationId, Vehicle: { organizationId }, begin: { gte: from, lte: to } },
        tripSort('startTime', 'desc'),
        {
          limit: 50,
          cursor: encodeSortCursor(
            tripSort('startTime', 'desc'),
            new Date((from.getTime() + to.getTime()) / 2),
            '00000000-0000-0000-0000-000000000000'
          ),
        }
      ),
  },
  {
    // routes/maintenance/records.ts: newest work first, the keyset read
    name: 'maintenance records',
    run: (prisma, { organizationId }) =>
      listRecordPage(
        { prisma } as unknown as FastifyInstance,
        { organizationId },
        recordSort('performedAt', 'desc'),
        {
          limit: 50,
        }
      ),
  },
  {
    // The same read from the middle of the window: its plan must match page 1.
    name: 'maintenance records, deep page',
    run: (prisma, { organizationId, from, to }) =>
      listRecordPage(
        { prisma } as unknown as FastifyInstance,
        { organizationId },
        recordSort('performedAt', 'desc'),
        {
          limit: 50,
          cursor: encodeSortCursor(
            recordSort('performedAt', 'desc'),
            new Date((from.getTime() + to.getTime()) / 2),
            '00000000-0000-0000-0000-000000000000'
          ),
        }
      ),
  },
];
