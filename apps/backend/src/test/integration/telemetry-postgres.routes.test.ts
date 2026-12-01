import type { FastifyInstance } from 'fastify';
import type { NormalizedMessage } from 'fleet-telematics-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.TELEMETRY_BACKEND = 'postgres';
// Leave the default mock setting enabled: explicit backend selection must win.
process.env.CLICKHOUSE_MOCK = 'true';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;
const DAY = 86_400_000;
const today = Date.now() - (Date.now() % DAY);
const at = (days: number, hour: number) => new Date(today + days * DAY + hour * 3_600_000);
const ident = `pg-routes-${Date.now()}`;
const orphan = `${ident}-unclaimed`;
const expired = `${ident}-expired`;
let app: FastifyInstance;
let organizationId: string;
let vehicleId: string;
let silentId: string;

function point(
  deviceIdent: string,
  timestamp: Date,
  fuelLevel = 0,
  mileage = 0
): NormalizedMessage {
  return {
    ident: deviceIdent,
    timestamp,
    fuelLevel,
    mileage,
    lat: 52,
    lon: 21,
    altitude: null,
    speed: 40,
    course: 90,
    satellites: 9,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: true,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    rawData: {},
  };
}

const headers = () => ({
  'x-test-org-id': organizationId,
  'x-test-user-id': 'pg-telemetry-routes',
  'x-test-role': 'ADMIN',
});

describeIntegration('Telemetry routes on Postgres', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    const org = await app.prisma.organization.create({
      data: { name: 'Postgres telemetry routes', slug: ident },
    });
    organizationId = org.id;
    const vehicle = await app.prisma.vehicle.create({
      data: {
        name: 'Reporting van',
        plateNumber: ident,
        organizationId,
        ...installed(organizationId, { ident }),
      },
    });
    vehicleId = vehicle.id;
    const silent = await app.prisma.vehicle.create({
      data: { name: 'Silent van', plateNumber: `${ident}-silent`, organizationId },
    });
    silentId = silent.id;
    // The level jumps 80 → 140 on the second day: the store sees the levels, the
    // refuel event says what was poured in.
    await app.prisma.event.create({
      data: {
        organizationId,
        vehicleId,
        type: 'FUEL_FILL',
        timestamp: at(-1, 9),
        value: 60,
        data: { fillAmount: 60 },
      },
    });
    await app.telemetry.insertBatch([
      point(ident, at(-2, 8), 100, 1000),
      point(ident, at(-2, 9), 90, 1020),
      point(ident, at(-1, 8), 80, 1040),
      point(ident, at(-1, 9), 140, 1050),
      point(ident, at(-1, 10), 130, 1100),
      point(orphan, at(-1, 11)),
      point(expired, at(-8, 8)),
    ]);
  });

  afterAll(async () => {
    if (!app) return;
    await app.prisma.telemetry.deleteMany({ where: { ident: { in: [ident, orphan, expired] } } });
    await app.prisma.telemetryHourly.deleteMany({
      where: { ident: { in: [ident, orphan, expired] } },
    });
    if (organizationId) {
      await app.prisma.vehicle.deleteMany({ where: { organizationId } });
      await app.prisma.device.deleteMany({ where: { organizationId } });
      await app.prisma.organization.delete({ where: { id: organizationId } });
    }
    await app.close();
  });

  it('reports freshness, unclaimed devices and silent vehicles from real telemetry', async () => {
    expect(app.telemetryBackend).toBe('postgres');
    const response = await app.inject({
      method: 'GET',
      url: '/v1/admin/fleet-health?days=7',
      headers: headers(),
    });
    expect(response.statusCode).toBe(200);
    const health = response.json();
    expect(health.freshness).toEqual([
      expect.objectContaining({
        id: vehicleId,
        ident,
        messages: 5,
        lastSeen: at(-1, 10).toISOString(),
      }),
    ]);
    expect(health.unclaimed).toContainEqual(
      expect.objectContaining({
        ident: orphan,
        messages: 1,
        maxSpeed: 40,
      })
    );
    expect(health.unclaimed).not.toContainEqual(expect.objectContaining({ ident: expired }));
    expect(health.silent).toEqual([{ id: silentId, name: 'Silent van', ident: null }]);
    expect(health.counts.reporting).toBe(1);
  });

  it('returns daily fuel buckets including the burn across midnight and a refill', async () => {
    const response = await app.inject({
      method: 'GET',
      headers: headers(),
      url: `/v1/fuel/timeseries?vehicleId=${vehicleId}&from=${at(-2, 0).toISOString()}&to=${at(0, 0).toISOString()}&bucket=day`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().rows).toEqual([
      expect.objectContaining({
        bucket: at(-2, 0).toISOString().slice(0, 10),
        fuelConsumed: 10,
        distance: 20,
        lPer100Km: 50,
        avgFuelLevel: 95,
      }),
      expect.objectContaining({
        bucket: at(-1, 0).toISOString().slice(0, 10),
        fuelConsumed: 20,
        distance: 60,
        lPer100Km: 33.33,
        avgFuelLevel: 116.7,
      }),
    ]);
  });
});
