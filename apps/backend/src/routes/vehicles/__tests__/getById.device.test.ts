import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../../../plugins/errorHandler.js';
import getByIdRoutes from '../getById.js';

/**
 * The tracker on the vehicle detail. Everyone may know what the device is;
 * only a manager may know its SIM number, and the Prisma row that carries it
 * must never reach the wire whole.
 */

const ORG = 'org_test';
const VEHICLE = '9e7823a3-b7e8-5149-abe3-7ca4c585f4a5';
const ORIGINAL_SKIP = process.env.SKIP_ADMIN_CHECK;

function buildApp(role: string, device: unknown): FastifyInstance {
  const app = Fastify();
  // As `plugins/responseCheck.ts` sets it: the schemas document, they do not serialize.
  app.setSerializerCompiler(() => (data: unknown) => JSON.stringify(data));
  app.decorate('prisma', {
    vehicle: {
      findUnique: async () => ({
        id: VEHICLE,
        organizationId: ORG,
        ident: null,

        driverAssignments: [],
        deviceAssignments: device ? [{ device }] : [],
      }),
      findMany: async () => [{ id: VEHICLE }],
    },
    deviceAssignment: { findMany: async () => [] },
    userVehicleGrant: { findMany: async () => [{ vehicleId: VEHICLE }] },
    userGroupGrant: { findMany: async () => [] },
    event: { findMany: async () => [] },
    auditLog: { findFirst: async () => null },
    $queryRaw: async () => [],
  } as never);
  app.addHook('onRequest', async (request) => {
    request.organizationId = ORG;
    request.role = role;
    request.userId = 'usr_test';
  });
  app.setErrorHandler((error: Error, _request, reply) =>
    reply.status(error instanceof AppError ? error.statusCode : 500).send({ error: error.message })
  );
  app.register(getByIdRoutes);
  return app;
}

const DEVICE = {
  deviceTypeName: 'Teltonika FMC650',
  phone: '+48 600 100 200',
  channel: { protocolName: 'teltonika' },
  deviceType: null,
};

describe('GET /v1/vehicles/:id device', () => {
  beforeEach(() => {
    delete process.env.SKIP_ADMIN_CHECK;
  });
  afterEach(() => {
    if (ORIGINAL_SKIP === undefined) delete process.env.SKIP_ADMIN_CHECK;
    else process.env.SKIP_ADMIN_CHECK = ORIGINAL_SKIP;
  });

  it('gives a MANAGER the SIM number', async () => {
    const body = (
      await buildApp('MANAGER', DEVICE).inject({ url: `/v1/vehicles/${VEHICLE}` })
    ).json();

    expect(body.device).toEqual({
      type: 'Teltonika FMC650',
      protocol: 'teltonika',
      phone: '+48 600 100 200',
    });
  });

  it('withholds the SIM number from a USER, and the Prisma row with it', async () => {
    const res = await buildApp('USER', DEVICE).inject({ url: `/v1/vehicles/${VEHICLE}` });

    expect(res.json().device).toEqual({
      type: 'Teltonika FMC650',
      protocol: 'teltonika',
      phone: null,
    });
    expect(res.body).not.toContain('600 100 200');
    expect(res.json()).not.toHaveProperty('deviceAssignments');
  });

  it("names the device's catalogue type when the provider gave no type name", async () => {
    const own = {
      deviceTypeName: null,
      channel: null,
      phone: '+48 600 109 109',
      deviceType: { vendor: 'Teltonika', model: 'FMC130', protocol: 'teltonika' },
    };
    const body = (await buildApp('MANAGER', own).inject({ url: `/v1/vehicles/${VEHICLE}` })).json();

    expect(body.device).toEqual({
      type: 'Teltonika FMC130',
      protocol: 'teltonika',
      phone: '+48 600 109 109',
    });
  });

  it('returns unknown metadata when there is no device', async () => {
    const body = (
      await buildApp('MANAGER', null).inject({ url: `/v1/vehicles/${VEHICLE}` })
    ).json();

    expect(body.device).toEqual({ type: null, protocol: null, phone: null });
  });
});
