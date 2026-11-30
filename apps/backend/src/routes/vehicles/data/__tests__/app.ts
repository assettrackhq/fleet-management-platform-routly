import Fastify, { type FastifyInstance } from 'fastify';
import type {
  MessageQuery,
  SeriesBucket,
  SeriesSource,
  TelemetryMessage,
} from 'fleet-telematics-store';
import { ZodError } from 'zod';
import { AppError } from '../../../../plugins/errorHandler.js';
import { requireManager, requireTenant } from '../../../../plugins/tenant.js';
import type { SensorDefinitions } from '../../../../services/sensors/definitions.js';
import vehicleDataRoutes from '../index.js';

/**
 * A bare Fastify with the data routes and the few decorators they read, so
 * the RBAC, window and paging rules run without Postgres or ClickHouse. The
 * telemetry stub answers from an in-memory log the way both stores do:
 * newest first, `[from, to]`, strictly before the cursor, `limit` rows.
 */

const ORG = 'org_test';
export const VEHICLE = '9e7823a3-b7e8-5149-abe3-7ca4c585f4a5';
const IDENT = '352093081234567';

export interface Fixture {
  role: 'USER' | 'MANAGER';
  assetClass?: 'POWERED' | 'UNPOWERED';
  messages?: TelemetryMessage[];
  definitions?: SensorDefinitions;
  openActivity?: { begin: Date } | null;
  /** When the tracker was installed in this vehicle; before it the log is someone else's. */
  allocatedAt?: Date | null;
  buckets?: SeriesBucket[];
}

export interface Built {
  app: FastifyInstance;
  seriesCalls: { sources: SeriesSource[]; bucketSeconds: number }[];
  messageCalls: (MessageQuery & { from: Date; to: Date })[];
}

export function message(at: string, overrides: Partial<TelemetryMessage> = {}): TelemetryMessage {
  return {
    ident: IDENT,
    timestamp: at,
    lat: 52.2297,
    lon: 21.0122,
    speed: 0,
    course: 90,
    ignition: 0,
    fuel_level: 0,
    mileage: 0,
    altitude: 110,
    satellites: 12,
    hdop: 0.8,
    gsm_signal: 0,
    battery_voltage: 0,
    external_voltage: 0,
    sensors: {},
    ...overrides,
  };
}

export function buildApp(fixture: Fixture): Built {
  const app = Fastify();
  // As `plugins/responseCheck.ts` sets it: the schemas document, they do not serialize.
  app.setSerializerCompiler(() => (data: unknown) => JSON.stringify(data));
  const log = [...(fixture.messages ?? [])].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const seriesCalls: Built['seriesCalls'] = [];
  const messageCalls: Built['messageCalls'] = [];

  app.decorate('requireTenant', requireTenant);
  app.decorate('requireManager', requireManager);
  app.decorate('prisma', {
    vehicle: {
      findUnique: async () => ({
        id: VEHICLE,
        deviceAssignments: [
          {
            beganAt: fixture.allocatedAt ?? null,
            device: { ident: IDENT, provider: null, providerDeviceId: null },
          },
        ],
        organizationId: ORG,
        assetClass: fixture.assetClass ?? 'POWERED',
      }),
      findMany: async () => [{ id: VEHICLE }],
    },
    // The open assignment, which began when the tracker went in; no row at all
    // when the fixture has no tracker.
    deviceAssignment: {
      findMany: async () => [
        {
          vehicleId: VEHICLE,
          beganAt: fixture.allocatedAt ?? new Date(0),
          endedAt: null,
          device: { ident: IDENT },
        },
      ],
    },
    userVehicleGrant: { findMany: async () => [{ vehicleId: VEHICLE }] },
    userGroupGrant: { findMany: async () => [] },
    activity: {
      findMany: async ({ where }: { where: { type: string } }) =>
        fixture.openActivity ? [{ type: where.type, begin: fixture.openActivity.begin }] : [],
      groupBy: async () => [],
    },
    geofence: { findMany: async () => [] },
    orgSetting: { findUnique: async () => null },
    systemSetting: { findUnique: async () => null },
  } as never);
  app.decorate('cache', {
    get: async () => null,
    set: async () => undefined,
    // No configured channel sources; the state route uses its channel defaults.
    getOrSet: async (key: string) =>
      key === 'device-index:v2'
        ? []
        : fixture.definitions
          ? { [VEHICLE]: fixture.definitions }
          : {},
  } as never);
  app.decorate('geocoding', { lookupCachedAddress: async () => 'Puławska 1, Warszawa' } as never);
  app.decorate('telemetry', {
    getLatestPositionByIdent: async () => log[0] ?? null,
    getMessagesByIdent: async (_ident: string, from: Date, to: Date, query: MessageQuery) => {
      messageCalls.push({ ...query, from, to });
      return log
        .filter((row) => {
          const at = new Date(row.timestamp);
          return at >= from && at <= to && (!query.before || at < query.before);
        })
        .slice(0, query.limit);
    },
    getSeriesByIdent: async (
      _ident: string,
      sources: SeriesSource[],
      _from: Date,
      _to: Date,
      bucketSeconds: number
    ) => {
      seriesCalls.push({ sources, bucketSeconds });
      return fixture.buckets ?? [];
    },
  } as never);

  app.addHook('onRequest', async (request) => {
    request.organizationId = ORG;
    request.role = fixture.role;
    request.userId = 'usr_test';
  });
  // The real handler's mapping, in the part these routes reach: a thrown
  // query schema is a 400 there, and would be a misleading 500 here.
  app.setErrorHandler((error: Error, _request, reply) =>
    reply
      .status(error instanceof AppError ? error.statusCode : error instanceof ZodError ? 400 : 500)
      .send({ error: error.message })
  );
  app.addHook('preHandler', app.requireTenant);
  app.register(vehicleDataRoutes);
  return { app, seriesCalls, messageCalls };
}

/** The bypass is live under NODE_ENV=test; a stray one would void every role check here. */
export function withoutAdminBypass(): () => void {
  const original = process.env.SKIP_ADMIN_CHECK;
  delete process.env.SKIP_ADMIN_CHECK;
  return () => {
    if (original === undefined) delete process.env.SKIP_ADMIN_CHECK;
    else process.env.SKIP_ADMIN_CHECK = original;
  };
}
