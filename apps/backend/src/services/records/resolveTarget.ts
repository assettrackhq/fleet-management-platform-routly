import type { PrismaClient } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { notFound } from '../../utils/httpErrors.js';
import type { RecordType, ResolvedRecordTarget } from './targets.js';

const FUEL_EVENT_TYPES = ['FUEL_FILL', 'FUEL_DRAIN'] as const;

/**
 * Tenant and vehicle-grant guard shared by all record notes and timelines.
 *
 * Each record reaches its organisation differently — a trip through its
 * vehicle, a maintenance record directly — and a guard written per route
 * would eventually scope one of them by id alone, which matches every
 * tenant. Unknown, foreign and ungranted ids all answer 404: telling them apart
 * is how a caller enumerates another organisation.
 */
export async function resolveRecordTarget(
  prisma: PrismaClient,
  organizationId: string,
  type: RecordType,
  id: string,
  request: Pick<FastifyRequest, 'role' | 'organizationId' | 'userId'>
): Promise<ResolvedRecordTarget> {
  // Templates and event types are not vehicle data: system rows keep their
  // visibility, independent of vehicle grants.
  const accessible =
    type === 'report-template' || type === 'event-type'
      ? null
      : toVehicleIdFilter(await resolveVehicleScope({ prisma }, request));
  const vehicleScope = accessible === null ? {} : { id: { in: accessible } };
  const Vehicle = { organizationId, ...vehicleScope };
  switch (type) {
    case 'trip': {
      const row = await prisma.activity.findFirst({
        where: { id, type: 'trip', Vehicle },
        select: { id: true, Vehicle: { select: { name: true } } },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.Vehicle.name };
    }
    case 'activity': {
      const row = await prisma.activity.findFirst({
        where: { id, Vehicle },
        select: { id: true, type: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.type };
    }
    case 'event':
    case 'fuel-event': {
      const row = await prisma.event.findFirst({
        where: {
          id,
          Vehicle,
          // A geofence or alert event is not a fuel event; its id 404s here.
          ...(type === 'fuel-event' && { type: { in: [...FUEL_EVENT_TYPES] } }),
        },
        select: { id: true, type: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.type };
    }
    case 'maintenance-record': {
      const row = await prisma.maintenanceRecord.findFirst({
        where: { id, organizationId, Vehicle },
        select: { id: true, name: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.name };
    }
    case 'vehicle': {
      if (accessible !== null && !accessible.includes(id)) notFound('Record not found');
      const row = await prisma.vehicle.findFirst({
        where: { id, organizationId },
        select: { id: true, name: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.name };
    }
    case 'event-type': {
      const row = await prisma.eventTypeConfig.findFirst({
        where: { id, OR: [{ organizationId: null }, { organizationId }] },
        select: { name: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.name };
    }
    case 'report-template': {
      const row = await prisma.reportTemplate.findFirst({
        where: { id, OR: [{ organizationId }, { organizationId: null, isDefault: true }] },
        select: { id: true, name: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.name };
    }
    case 'driver': {
      const row = await prisma.driver.findFirst({
        where: {
          id,
          organizationId,
          ...(accessible !== null && {
            assignments: { some: { endedAt: null, vehicleId: { in: accessible } } },
          }),
        },
        select: { id: true, name: true },
      });
      if (!row) notFound('Record not found');
      return { organizationId, name: row.name };
    }
  }
}
