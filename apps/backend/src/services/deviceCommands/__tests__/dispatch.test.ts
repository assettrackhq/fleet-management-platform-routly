import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandError } from '../../telemetry-providers/commands.js';
import { dispatchCommand } from '../DeviceCommandService.js';
import { resetCommandSenders } from '../senders.js';

/**
 * What the row says after the gateway has had its turn.
 *
 * The thing worth pinning is that the command is written before it is sent and
 * updated afterwards, in both directions. A dispatch that only writes on
 * success leaves "who stopped that truck" unanswerable on exactly the runs
 * where somebody will ask.
 */

const ORIGINAL_ENV = { ...process.env };

function harness(over: { vehicle?: Record<string, unknown> | null; gatewayFails?: boolean } = {}) {
  const created = { id: 'cmd_1' };
  const create = vi.fn(async () => created);
  const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    ...created,
    ...data,
  }));

  const fetchMock = vi.fn(async () =>
    over.gatewayFails
      ? new Response('Command type not supported', { status: 400 })
      : new Response(JSON.stringify({ id: 4242 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
  );
  vi.stubGlobal('fetch', fetchMock);

  const fastify = {
    prisma: {
      vehicle: {
        findFirst: async () =>
          over.vehicle === undefined
            ? {
                id: 'veh_1',
                deviceAssignments: [
                  { device: { provider: 'traccar', providerDeviceId: '17', ident: '358' } },
                ],
                archivedAt: null,
              }
            : over.vehicle,
      },
      deviceCommand: { create, update },
    },
    telemetry: {
      getLatestPositionByIdent: async () => ({ speed: 0, timestamp: new Date().toISOString() }),
    },
  } as unknown as FastifyInstance;

  return { fastify, create, update, fetchMock };
}

const input = {
  organizationId: 'org_1',
  vehicleId: 'veh_1',
  type: 'ENGINE_STOP' as const,
  payload: {},
  requestedById: 'usr_1',
};

beforeEach(() => {
  resetCommandSenders();
  process.env.TRACCAR_URL = 'https://traccar.example';
  process.env.TRACCAR_API_TOKEN = 'tok';
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  resetCommandSenders();
  vi.unstubAllGlobals();
});

describe('a command that goes out', () => {
  it('is written first and marked sent afterwards', async () => {
    const { fastify, create, update } = harness();

    const outcome = await dispatchCommand(fastify, input);

    expect(outcome.ok).toBe(true);
    expect(create).toHaveBeenCalledOnce();
    expect(update.mock.calls[0][0].data).toMatchObject({ status: 'SENT', providerRef: '4242' });
  });

  it('reaches Traccar in Traccar’s own vocabulary', async () => {
    const { fastify, fetchMock } = harness();

    await dispatchCommand(fastify, input);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://traccar.example/api/commands/send');
    expect(JSON.parse(String(init.body))).toEqual({
      deviceId: 17,
      type: 'engineStop',
      attributes: {},
    });
  });
});

describe('a command that does not', () => {
  it('keeps the row and records what the gateway said', async () => {
    const { fastify, update } = harness({ gatewayFails: true });

    const outcome = await dispatchCommand(fastify, input);

    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(502);
    expect(outcome.reason).toBe('Command type not supported');
    expect(update.mock.calls[0][0].data).toMatchObject({
      status: 'FAILED',
      error: 'Command type not supported',
    });
  });

  it('never reaches the gateway when the vehicle is moving', async () => {
    const { fastify, create, fetchMock } = harness();
    (fastify as unknown as { telemetry: { getLatestPositionByIdent: () => unknown } }).telemetry = {
      getLatestPositionByIdent: async () => ({ speed: 70, timestamp: new Date().toISOString() }),
    };

    const outcome = await dispatchCommand(fastify, input);

    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(409);
    // Nothing written either: it was never a command, it was a refusal.
    expect(create).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says so when the deployment has no gateway configured', async () => {
    process.env.TRACCAR_URL = '';
    process.env.TRACCAR_API_TOKEN = '';
    resetCommandSenders();
    const { fastify } = harness();

    const outcome = await dispatchCommand(fastify, input);

    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
    expect(outcome.reason).toContain('not configured');
  });

  it('refuses a type the gateway cannot express', async () => {
    process.env.TRACCAR_URL = '';
    process.env.TRACCAR_API_TOKEN = '';
    process.env.FLESPI_TOKEN = 'flespi-token';
    resetCommandSenders();
    const { fastify } = harness({
      vehicle: {
        id: 'veh_1',
        deviceAssignments: [
          { device: { provider: 'flespi', providerDeviceId: '99', ident: '358' } },
        ],
        archivedAt: null,
      },
    });

    const outcome = await dispatchCommand(fastify, { ...input, type: 'REBOOT' });

    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.reason).toBe('flespi cannot carry REBOOT');
  });

  it('is a plain 404 for a vehicle in another tenant', async () => {
    const { fastify } = harness({ vehicle: null });
    const outcome = await dispatchCommand(fastify, input);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(404);
  });
});

describe('CommandError', () => {
  it('marks a server-side failure as worth retrying', () => {
    expect(new CommandError('gateway down', true).isTransient).toBe(true);
    expect(new CommandError('bad request').isTransient).toBe(false);
  });
});
