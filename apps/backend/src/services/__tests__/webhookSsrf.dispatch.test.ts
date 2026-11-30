import { describe, expect, it, vi } from 'vitest';
import type { DeliverableSubscription, FetchLike, WebhookEventPayload } from '../webhooks/types.js';
import { BlockedWebhookUrlError } from '../webhooks/urlGuard.js';
import { WebhookDispatcher } from '../webhooks/WebhookDispatcher.js';
import { WebhookSweeper } from '../webhooks/WebhookSweeper.js';
import { noopLog } from './webhookSsrf.fixtures.js';

describe('WebhookDispatcher delivery-time SSRF re-validation', () => {
  const subscription: DeliverableSubscription = {
    id: 'sub_1',
    organizationId: 'org_1',
    url: 'http://169.254.169.254/latest/meta-data/',
    secret: 'whsec_test',
    headers: {},
  };
  const payload: WebhookEventPayload = {
    id: 'evt_1',
    type: 'TRIP_END',
    vehicleId: 'veh_1',
    timestamp: '2026-01-01T00:00:00.000Z',
    data: {},
    organizationId: 'org_1',
  };

  it('marks FAILED (not crash) and never fetches a blocked target', async () => {
    const updates: Array<{ data: Record<string, unknown> }> = [];
    const prisma = {
      webhookDelivery: {
        update: vi.fn(async (args: { data: Record<string, unknown> }) => {
          updates.push(args);
          return {};
        }),
      },
    };
    const fetchImpl = vi.fn<FetchLike>(async () => ({ status: 200, text: async () => 'ok' }));
    const blockingGuard = async (url: string) => {
      throw new BlockedWebhookUrlError(`blocked ${url}`);
    };
    const dispatcher = new WebhookDispatcher({
      prisma: prisma as never,
      log: noopLog,
      fetchImpl,
      urlGuard: blockingGuard,
    });

    await dispatcher.attemptDelivery('del_1', subscription, payload, 0);

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(updates).toHaveLength(1);
    expect(updates[0].data.status).toBe('FAILED');
    expect(String(updates[0].data.failureReason)).toMatch(/blocked/i);
  });
});

describe('WebhookSweeper picks up NULL nextRetryAt rows', () => {
  it('claims due rows, null included, with SKIP LOCKED', async () => {
    const queryRaw = vi.fn(async (_sql: { sql: string }) => []);
    const prisma = {
      $queryRaw: queryRaw,
      webhookDelivery: { findMany: vi.fn(), update: vi.fn() },
      event: { findMany: vi.fn(async () => []) },
    };
    const sweeper = new WebhookSweeper(prisma as never, noopLog, {
      attemptDelivery: vi.fn(),
    } as never);

    await sweeper.tick();

    expect(queryRaw).toHaveBeenCalledTimes(1);
    const sql = queryRaw.mock.calls[0]![0].sql;
    expect(sql).toContain("IN ('PENDING', 'FAILED')");
    expect(sql).toContain('"next_retry_at" IS NULL OR "next_retry_at" <= now()');
    expect(sql).toContain('FOR UPDATE SKIP LOCKED');
  });

  it('re-attempts a recovered PENDING row whose immediate attempt was lost', async () => {
    const due = [
      {
        id: 'del_lost',
        eventId: 'evt_1',
        attemptCount: 0,
        subscription: {
          id: 'sub_1',
          organizationId: 'org_1',
          url: 'https://good.example/hook',
          secret: 's',
          headers: {},
          isEnabled: true,
        },
      },
    ];
    const prisma = {
      $queryRaw: vi.fn(async () => [{ id: 'del_lost' }]),
      webhookDelivery: { findMany: vi.fn(async () => due), update: vi.fn() },
      event: {
        findMany: vi.fn(async () => [
          { id: 'evt_1', vehicleId: 'veh_1', type: 'TRIP_END', timestamp: new Date(), data: {} },
        ]),
      },
    };
    const attemptDelivery = vi.fn(async () => {});
    const sweeper = new WebhookSweeper(prisma as never, noopLog, { attemptDelivery } as never);

    const processed = await sweeper.tick();

    expect(processed).toBe(1);
    expect(attemptDelivery).toHaveBeenCalledWith(
      'del_lost',
      expect.anything(),
      expect.anything(),
      0
    );
  });
});
