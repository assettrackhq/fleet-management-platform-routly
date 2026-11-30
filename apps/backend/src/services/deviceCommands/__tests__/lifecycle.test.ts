import type { DeviceCommand } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandCapable } from '../../telemetry-providers/commands.js';

const sender: CommandCapable = {
  supports: ['CUSTOM'],
  send: vi.fn(),
  fetchOutcome: vi.fn(),
  cancel: vi.fn(async () => undefined),
};

vi.mock('../senders.js', () => ({ commandSenderFor: () => sender }));

const { cancelCommand, reconcileCommands } = await import('../lifecycle.js');

const NOW = new Date('2026-10-20T12:00:00Z');

function command(over: Partial<DeviceCommand> = {}): DeviceCommand {
  return {
    id: 'c1',
    organizationId: 'o1',
    vehicleId: 'v1',
    type: 'CUSTOM',
    payload: {},
    provider: 'flespi',
    status: 'SENT',
    providerRef: '77',
    error: null,
    ttlSeconds: 3600,
    expiresAt: new Date(NOW.getTime() + 3600_000),
    response: null,
    requestedById: null,
    sentAt: new Date(NOW.getTime() - 60_000),
    executedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...over,
  };
}

function fakeApp(rows: DeviceCommand[]) {
  const updateMany = vi.fn(async () => ({ count: 1 }));
  const app = {
    log: { warn: vi.fn() },
    prisma: {
      vehicle: {
        findUnique: async () => ({
          id: 'v1',
          deviceAssignments: [{ device: { ident: '1', providerDeviceId: '9', deviceType: null } }],
        }),
      },
      deviceCommand: {
        findMany: async () => rows,
        findFirst: async () => rows[0] ?? null,
        findUniqueOrThrow: async () => ({ ...rows[0], status: 'CANCELLED' }),
        updateMany,
      },
    },
  } as unknown as FastifyInstance;
  return { app, updateMany };
}

beforeEach(() => vi.clearAllMocks());

describe('reconcileCommands', () => {
  it('marks a command the device ran as EXECUTED with its response', async () => {
    vi.mocked(sender.fetchOutcome as NonNullable<CommandCapable['fetchOutcome']>).mockResolvedValue(
      {
        state: 'executed',
        response: 'OK',
        at: null,
      }
    );
    const { app, updateMany } = fakeApp([command()]);
    expect(await reconcileCommands(app, NOW)).toEqual({ executed: 1, failed: 0, expired: 0 });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'c1', status: 'SENT' },
      data: { status: 'EXECUTED', executedAt: NOW, response: 'OK' },
    });
  });

  it('marks a command the device rejected as FAILED', async () => {
    vi.mocked(sender.fetchOutcome as NonNullable<CommandCapable['fetchOutcome']>).mockResolvedValue(
      {
        state: 'failed',
        reason: 'nope',
      }
    );
    const { app } = fakeApp([command()]);
    expect(await reconcileCommands(app, NOW)).toEqual({ executed: 0, failed: 1, expired: 0 });
  });

  it('leaves a pending command inside its TTL alone', async () => {
    vi.mocked(sender.fetchOutcome as NonNullable<CommandCapable['fetchOutcome']>).mockResolvedValue(
      {
        state: 'pending',
      }
    );
    const { app, updateMany } = fakeApp([command()]);
    expect(await reconcileCommands(app, NOW)).toEqual({ executed: 0, failed: 0, expired: 0 });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('withdraws and expires a pending command past its TTL', async () => {
    vi.mocked(sender.fetchOutcome as NonNullable<CommandCapable['fetchOutcome']>).mockResolvedValue(
      {
        state: 'pending',
      }
    );
    const { app, updateMany } = fakeApp([command({ expiresAt: new Date(NOW.getTime() - 1) })]);
    expect(await reconcileCommands(app, NOW)).toEqual({ executed: 0, failed: 0, expired: 1 });
    expect(sender.cancel).toHaveBeenCalledWith('77', { providerDeviceId: '9', ident: '1' });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'c1', status: 'SENT' },
      data: { status: 'EXPIRED' },
    });
  });

  it('keeps going when one gateway lookup throws', async () => {
    vi.mocked(sender.fetchOutcome as NonNullable<CommandCapable['fetchOutcome']>)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce({ state: 'executed', response: null, at: null });
    const { app } = fakeApp([command({ id: 'a' }), command({ id: 'b' })]);
    expect(await reconcileCommands(app, NOW)).toEqual({ executed: 1, failed: 0, expired: 0 });
  });
});

describe('cancelCommand', () => {
  it('cancels a queued command and withdraws it from the gateway', async () => {
    const { app } = fakeApp([command()]);
    const outcome = await cancelCommand(app, 'o1', 'c1');
    expect(outcome).toMatchObject({ ok: true, command: { status: 'CANCELLED' } });
    expect(sender.cancel).toHaveBeenCalled();
  });

  it('refuses a command that already finished', async () => {
    const { app } = fakeApp([command({ status: 'EXECUTED' })]);
    expect(await cancelCommand(app, 'o1', 'c1')).toMatchObject({ ok: false });
    expect(sender.cancel).not.toHaveBeenCalled();
  });
});
