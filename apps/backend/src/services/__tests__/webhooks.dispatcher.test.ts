import { describe, expect, it, vi } from 'vitest';
import { buildSignatureHeader, verifySignature } from '../webhooks/signing.js';
import type { DeliverableSubscription, FetchLike, WebhookEventPayload } from '../webhooks/types.js';
import { WebhookDispatcher } from '../webhooks/WebhookDispatcher.js';

const noopLog = {
  warn: () => {},
  error: () => {},
  info: () => {},
  debug: () => {},
} as unknown as import('fastify').FastifyBaseLogger;

// Bypass the SSRF guard for the transport tests (they target reserved
// `.test` hosts that never resolve); urlGuard is exercised separately.
const allowAllUrlGuard = async () => {};

const subscription: DeliverableSubscription = {
  id: 'sub_1',
  organizationId: 'org_1',
  url: 'https://example.test/hook',
  secret: 'whsec_test',
  headers: { 'X-Custom': 'yes' },
};

const payload: WebhookEventPayload = {
  id: 'evt_1',
  type: 'TRIP_END',
  vehicleId: 'veh_1',
  timestamp: '2026-01-01T00:00:00.000Z',
  data: { distance: 12 },
  organizationId: 'org_1',
};

function makePrismaStub() {
  const updates: Array<{ where: { id: string }; data: Record<string, unknown> }> = [];
  return {
    updates,
    webhookDelivery: {
      update: vi.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => {
        updates.push(args);
        return { id: args.where.id, ...args.data };
      }),
    },
  };
}

describe('WebhookDispatcher.attemptDelivery (stubbed fetch)', () => {
  it('builds the correct signed headers + JSON payload shape', () => {
    const dispatcher = new WebhookDispatcher({
      prisma: makePrismaStub() as never,
      log: noopLog,
    });
    const rawBody = JSON.stringify(payload);
    const headers = dispatcher.buildHeaders(subscription, payload, rawBody, 'del_1');

    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['X-Routly-Event']).toBe('TRIP_END');
    expect(headers['X-Routly-Delivery']).toBe('del_1');
    expect(headers['X-Custom']).toBe('yes'); // custom header preserved
    expect(headers['X-Routly-Signature']).toBe(buildSignatureHeader(rawBody, subscription.secret));
  });

  it('marks DELIVERED and signs the exact body on a 2xx response', async () => {
    let seenBody = '';
    let seenSig = '';
    const fetchImpl: FetchLike = async (_url, init) => {
      seenBody = init.body;
      seenSig = init.headers['X-Routly-Signature'];
      return { status: 200, text: async () => 'ok' };
    };
    const prisma = makePrismaStub();
    const dispatcher = new WebhookDispatcher({
      prisma: prisma as never,
      log: noopLog,
      fetchImpl,
      urlGuard: allowAllUrlGuard,
    });

    await dispatcher.attemptDelivery('del_1', subscription, payload, 0);

    expect(verifySignature(seenBody, subscription.secret, seenSig)).toBe(true);
    expect(prisma.updates).toHaveLength(1);
    expect(prisma.updates[0].data).toMatchObject({
      status: 'DELIVERED',
      statusCode: 200,
      attemptCount: 1,
    });
    expect(prisma.updates[0].data.nextRetryAt).toBeNull();
  });

  it('marks FAILED and schedules a retry on a non-2xx response', async () => {
    const fetchImpl: FetchLike = async () => ({ status: 500, text: async () => 'boom' });
    const prisma = makePrismaStub();
    const dispatcher = new WebhookDispatcher({
      prisma: prisma as never,
      log: noopLog,
      fetchImpl,
      urlGuard: allowAllUrlGuard,
    });

    await dispatcher.attemptDelivery('del_1', subscription, payload, 0);

    const data = prisma.updates[0].data;
    expect(data.status).toBe('FAILED');
    expect(data.statusCode).toBe(500);
    expect(data.attemptCount).toBe(1);
    expect(data.failureReason).toBe('HTTP 500');
    expect(data.nextRetryAt).toBeInstanceOf(Date);
  });

  it('marks FAILED on a network/timeout error', async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error('network down');
    };
    const prisma = makePrismaStub();
    const dispatcher = new WebhookDispatcher({
      prisma: prisma as never,
      log: noopLog,
      fetchImpl,
      urlGuard: allowAllUrlGuard,
    });

    await dispatcher.attemptDelivery('del_1', subscription, payload, 0);

    const data = prisma.updates[0].data;
    expect(data.status).toBe('FAILED');
    expect(data.failureReason).toBe('network down');
    expect(data.statusCode).toBeNull();
  });

  it('DEADLETTERs once maxAttempts is exhausted', async () => {
    const fetchImpl: FetchLike = async () => ({ status: 503, text: async () => '' });
    const prisma = makePrismaStub();
    const dispatcher = new WebhookDispatcher({
      prisma: prisma as never,
      log: noopLog,
      fetchImpl,
      urlGuard: allowAllUrlGuard,
      config: { maxAttempts: 3 },
    });

    // priorAttemptCount 2 → this is attempt 3 → exhausted.
    await dispatcher.attemptDelivery('del_1', subscription, payload, 2);

    const data = prisma.updates[0].data;
    expect(data.status).toBe('DEADLETTER');
    expect(data.attemptCount).toBe(3);
    expect(data.nextRetryAt).toBeNull();
  });
});
