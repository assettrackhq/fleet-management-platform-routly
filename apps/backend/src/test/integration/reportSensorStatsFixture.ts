import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { expect } from 'vitest';
import type { ReportConfig } from '../../services/reports/types.js';
import type { NormalizedMessage } from '../../types/index.js';
import { installed } from '../deviceRows.js';

const BASE = new Date('2026-09-01T00:00:00Z').getTime();
export const DAY = 86_400_000;
export const FROM = new Date(BASE).toISOString();
const TO = new Date(BASE + 30 * DAY).toISOString();
export const IDENTS = ['report-stats-truck', 'report-stats-van'];
export const BOUND = Array.from({ length: 100 }, (_, i) => `report-stats-bound-${i}`);

export const headers = (org: string, user: string) => ({
  'x-test-org-id': org,
  'x-test-user-id': user,
  'x-test-role': 'ADMIN',
});

export function point(ident: string, day: number, fuelLevel: number, temp?: number) {
  return {
    ident,
    timestamp: new Date(BASE + day * DAY),
    lat: 59.3,
    lon: 18.0,
    speed: 40,
    course: 0,
    ignition: true,
    fuelLevel,
    rawData: temp === undefined ? {} : { temp },
  } as unknown as NormalizedMessage;
}

export async function unit(
  prisma: PrismaClient,
  org: string,
  name: string,
  ident: string,
  withTemperature: boolean
) {
  const vehicle = await prisma.vehicle.create({
    data: {
      name,
      plateNumber: name,
      organizationId: org,
      ...installed(org, { ident }),
      ownSensors: true,
    },
  });
  await prisma.sensor.createMany({
    data: [
      { type: 'fuel_level', name: 'fuelLevel', parameter: 'fuel', unit: 'L' },
      ...(withTemperature
        ? [{ type: 'temperature', name: 'cargoTemp', parameter: 'temp', unit: '°C' }]
        : []),
    ].map((sensor) => ({ ...sensor, organizationId: org, vehicleId: vehicle.id })),
  });
  return vehicle.id;
}

export async function template(
  prisma: PrismaClient,
  org: string,
  columns: string[],
  reportType: ReportConfig['reportType'] = 'OBJECTS',
  rowGroupBy: ReportConfig['rowGroupBy'] = 'VEHICLE'
) {
  return prisma.reportTemplate.create({
    data: {
      organizationId: org,
      name: `${reportType} ${columns.join(',')}`,
      reportType,
      rowGroupBy,
      config: { reportType, rowGroupBy, eventTypes: [], columns },
    },
  });
}

export async function start(app: FastifyInstance, org: string, user: string, templateId: string) {
  const made = await app.inject({
    method: 'POST',
    url: `/v1/reports/templates/${templateId}/runs`,
    headers: headers(org, user),
    payload: { from: FROM, to: TO },
  });
  expect(made.statusCode).toBe(202);
  return made.json().id as string;
}

export async function finish(app: FastifyInstance, org: string, user: string, runId: string) {
  await app.jobs.tick();
  const response = await app.inject({
    method: 'GET',
    url: `/v1/reports/runs/${runId}`,
    headers: headers(org, user),
  });
  return response.json();
}

/** 100 units, two readings each: enough rows that per-row queries would show. */
export async function seedBoundFleet(
  prisma: PrismaClient,
  app: FastifyInstance,
  org: string,
  idents: string[]
) {
  const vehicles = await Promise.all(
    idents.map((ident, i) =>
      prisma.vehicle.create({
        data: {
          name: `Bound ${i}`,
          plateNumber: `BND-${i}`,
          organizationId: org,
          ...installed(org, { ident }),
          ownSensors: true,
        },
      })
    )
  );
  await prisma.sensor.createMany({
    data: vehicles.flatMap((vehicle) =>
      [
        { type: 'fuel_level', name: 'fuelLevel', parameter: 'fuel', unit: 'L' },
        { type: 'temperature', name: 'cargoTemp', parameter: 'temp', unit: '°C' },
      ].map((sensor) => ({ ...sensor, organizationId: org, vehicleId: vehicle.id }))
    ),
  });
  await prisma.event.createMany({
    data: vehicles.map((vehicle) => ({
      organizationId: org,
      vehicleId: vehicle.id,
      type: 'TRIP_END',
      timestamp: new Date(BASE + 5 * DAY),
      data: { distance: 10, duration: 600, maxSpeed: 80 },
    })),
  });
  await app.telemetry.insertBatch(
    idents.flatMap((ident) => [point(ident, 0, 50, 20), point(ident, 29, 40, 25)])
  );
}

export async function cleanupReportStats(
  prisma: PrismaClient,
  app: FastifyInstance,
  orgs: string[]
) {
  await prisma.telemetry.deleteMany({ where: { ident: { in: [...IDENTS, ...BOUND] } } });
  await prisma.reportRun.deleteMany({ where: { organizationId: { in: orgs } } });
  await prisma.job.deleteMany({ where: { organizationId: { in: orgs } } });
  await prisma.reportTemplate.deleteMany({ where: { organizationId: { in: orgs } } });
  await prisma.vehicle.deleteMany({ where: { organizationId: { in: orgs } } });
  await prisma.user.deleteMany({ where: { organizationId: { in: orgs } } });
  await prisma.organization.deleteMany({ where: { id: { in: orgs } } });
  await app.close();
}
