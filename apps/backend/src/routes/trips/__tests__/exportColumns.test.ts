import Fastify, { type FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ calls: [] as Array<{ columns: unknown; rows: unknown }> }));

vi.mock('../../../services/branding.js', () => ({ getBrandingSettings: async () => ({}) }));
vi.mock('../../../services/pdf/table.js', () => ({
  exportSimplePdf: async (input: { columns: unknown; rows: unknown }) => {
    pdf.calls.push({ columns: input.columns, rows: input.rows });
    return Buffer.from('%PDF');
  },
}));

const { csvExportRoutes } = await import('../export/csv.js');

/** The export follows the logbook: the columns it shows, in its order, sorted as it is. */

const TRIP = {
  id: 'trip_1',
  organizationId: 'org_test',
  vehicleId: 'veh_1',
  driverId: null,
  type: 'trip',
  begin: new Date('2026-03-01T08:00:00Z'),
  end: new Date('2026-03-01T08:30:00Z'),
  distanceM: 12345,
  durationS: 1800,
  maxSpeedKmh: 88.4,
  fuelUsedL: null,
  startLat: null,
  startLon: null,
  endLat: null,
  endLon: null,
  createdAt: new Date('2026-03-01T08:30:00Z'),
  updatedAt: new Date('2026-03-01T08:30:00Z'),
  tripDetail: {
    startAddress: 'A street',
    endAddress: 'B street',
    tripType: 'BUSINESS',
    tripCategory: null,
    mileageRate: null,
    tags: [],
  },
  Vehicle: { name: 'Van 1', plateNumber: 'WX 123' },
  Driver: { name: 'Ann' },
  expenses: [],
};

let findManyArgs: { orderBy?: unknown } | undefined;

function buildApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {
    activity: {
      findMany: async (args: { orderBy?: unknown }) => {
        findManyArgs = args;
        return [TRIP];
      },
    },
  } as never);
  app.addHook('onRequest', async (request) => {
    request.organizationId = 'org_test';
    request.role = 'ADMIN';
    request.userId = 'usr_test';
  });
  app.register(csvExportRoutes);
  return app;
}

const RANGE = 'from=2026-03-01T00:00:00Z&to=2026-03-31T23:59:59Z';

async function exportCsv(query: string) {
  const res = await buildApp().inject({ url: `/v1/trips/export?${RANGE}${query}` });
  expect(res.statusCode).toBe(200);
  return res.body.split('\n');
}

describe('GET /v1/trips/export columns and sort', () => {
  beforeEach(() => {
    pdf.calls.length = 0;
    findManyArgs = undefined;
  });

  it('keeps the default columns and oldest-first order when none are sent', async () => {
    const [header] = await exportCsv('');
    expect(header).toBe(
      'Date,Vehicle,Plate,Start Address,End Address,Distance (km),Duration (min),Type,Category,Expenses,Mileage Rate,Reimbursement'
    );
    expect(findManyArgs?.orderBy).toEqual([{ begin: 'asc' }, { id: 'asc' }]);
  });

  it('exports a subset in the order sent', async () => {
    const [header, row] = await exportCsv('&columns=distance,vehicle,driver,maxSpeed');
    expect(header).toBe('Distance (km),Vehicle,Driver,Max Speed (km/h)');
    expect(row).toBe('"12.35","Van 1","Ann","88"');
  });

  it('drops keys it does not know, so the list cannot read other fields', async () => {
    const [header] = await exportCsv('&columns=select,vehicle,organizationId,score');
    expect(header).toBe('Vehicle');
  });

  it('orders rows with the list sort', async () => {
    await exportCsv('&sort=distance&dir=desc');
    expect(findManyArgs?.orderBy).toEqual([{ distanceM: 'desc' }, { id: 'desc' }]);
  });

  it('refuses a sort the list does not know', async () => {
    const res = await buildApp().inject({ url: `/v1/trips/export?${RANGE}&sort=notes` });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('gives the PDF the same columns as the CSV', async () => {
    const res = await buildApp().inject({
      url: `/v1/trips/export?${RANGE}&format=pdf&columns=tripType,from`,
    });
    expect(res.statusCode).toBe(200);
    expect(pdf.calls[0]?.columns).toEqual([
      { key: 'tripType', label: 'Type' },
      { key: 'from', label: 'Start Address' },
    ]);
    expect(pdf.calls[0]?.rows).toEqual([{ tripType: 'BUSINESS', from: 'A street' }]);
  });
});
