/**
 * Sensor statistics as report columns (#266), through the real report-run
 * route: every format reads the cells the generator wrote, and only an
 * OBJECTS/VEHICLE report has them at all.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BOUND,
  cleanupReportStats,
  DAY,
  FROM,
  finish,
  headers,
  IDENTS,
  point,
  seedBoundFleet,
  start,
  template,
  unit,
} from './reportSensorStatsFixture.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';
process.env.TELEMETRY_BACKEND = 'postgres';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let adminId: string;
let boundOrgId: string;
let boundAdminId: string;

describeIntegration('Sensor statistics as report columns', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    orgId = (
      await prisma.organization.create({
        data: { name: 'Report Stats', slug: 'test-report-sensor-stats' },
      })
    ).id;
    adminId = (
      await prisma.user.create({
        data: {
          email: 'report-stats@test.com',
          name: 'Stats',
          role: 'ADMIN',
          organizationId: orgId,
        },
      })
    ).id;
    const vehicles = [
      await unit(prisma, orgId, 'Truck', IDENTS[0], true),
      await unit(prisma, orgId, 'Van', IDENTS[1], false),
    ];
    // A report row exists for a vehicle that had an event in the period.
    await prisma.event.createMany({
      data: vehicles.map((vehicleId) => ({
        organizationId: orgId,
        vehicleId,
        type: 'TRIP_END',
        timestamp: new Date(new Date(FROM).getTime() + 5 * DAY),
        data: { distance: 10, duration: 600, maxSpeed: 80 },
      })),
    });

    await prisma.telemetry.deleteMany({ where: { ident: { in: IDENTS } } });
    await app.telemetry.insertBatch([
      point(IDENTS[0], 0, 60, 20),
      point(IDENTS[0], 10, 50, 30),
      point(IDENTS[0], 29, 40, 25),
      point(IDENTS[1], 0, 30),
      point(IDENTS[1], 29, 20),
    ]);
  });

  afterAll(async () => {
    if (!prisma) return;
    await cleanupReportStats(prisma, app, [orgId, boundOrgId].filter(Boolean));
  });

  it('writes each vehicle’s statistic cells and exports them to CSV', async () => {
    const saved = await template(prisma, orgId, [
      'vehicleName',
      'stat.fuel_level.initial',
      'stat.fuel_level.final',
      'stat.temperature.max',
    ]);
    const runId = await start(app, orgId, adminId, saved.id);
    const run = await finish(app, orgId, adminId, runId);

    expect(run).toMatchObject({ status: 'SUCCEEDED', rowCount: 2 });
    const rows = new Map<string, Record<string, unknown>>(
      run.result.rows.map((row: Record<string, unknown>) => [row.vehicleName, row])
    );
    expect(rows.get('Truck')).toMatchObject({
      'stat.fuel_level.initial': 60,
      'stat.fuel_level.final': 40,
      'stat.temperature.max': 30,
    });
    // The van has no temperature sensor, so that cell is null rather than 0.
    expect(rows.get('Van')).toMatchObject({
      'stat.fuel_level.initial': 30,
      'stat.fuel_level.final': 20,
      'stat.temperature.max': null,
    });

    const csv = await app.inject({
      method: 'GET',
      url: `/v1/reports/runs/${runId}/export?format=csv&columns=vehicleName,stat.fuel_level.initial,stat.fuel_level.final,stat.temperature.max`,
      headers: headers(orgId, adminId),
    });
    expect(csv.statusCode).toBe(200);
    const lines = csv.body.split('\n');
    expect(lines[0]).toBe(
      '"Vehicle";"Fuel level: initial (L)";"Fuel level: final (L)";"Temperature: max (°C)"'
    );
    expect(lines.find((line: string) => line.includes('Truck'))).toBe('"Truck";"60";"40";"30"');
    expect(lines.find((line: string) => line.includes('Van'))).toBe('"Van";"30";"20";""');
  });

  it('refuses a statistic column on an EVENTS report export', async () => {
    const saved = await template(prisma, orgId, ['timestamp', 'vehicleName'], 'EVENTS');
    const runId = await start(app, orgId, adminId, saved.id);
    await finish(app, orgId, adminId, runId);

    const response = await app.inject({
      method: 'GET',
      url: `/v1/reports/runs/${runId}/export?format=csv&columns=stat.fuel_level.initial`,
      headers: headers(orgId, adminId),
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().detail).toBe('Unknown report column');
  });

  it('asks the telemetry store once, not once per vehicle, over 100 units', async () => {
    boundOrgId = (
      await prisma.organization.create({
        data: { name: 'Report Stats Bound', slug: 'test-report-sensor-stats-bound' },
      })
    ).id;
    boundAdminId = (
      await prisma.user.create({
        data: {
          email: 'report-stats-bound@test.com',
          name: 'Bound',
          role: 'ADMIN',
          organizationId: boundOrgId,
        },
      })
    ).id;
    await seedBoundFleet(prisma, app, boundOrgId, BOUND);

    const spy = vi.spyOn(app.telemetry, 'getIntervalStatsByIdent');
    // One sensor type: 100 windows, so two store queries at 50 per batch.
    // A query per vehicle would be 100.
    const saved = await template(prisma, boundOrgId, [
      'vehicleName',
      'stat.fuel_level.initial',
      'stat.fuel_level.final',
    ]);
    const started = Date.now();
    const runId = await start(app, boundOrgId, boundAdminId, saved.id);
    const run = await finish(app, boundOrgId, boundAdminId, runId);
    const elapsed = Date.now() - started;

    expect(run.result.rows).toHaveLength(100);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
    expect(elapsed).toBeLessThan(10_000);
    spy.mockRestore();
  });
});
