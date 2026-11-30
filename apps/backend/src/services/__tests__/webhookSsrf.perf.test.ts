import { afterEach, describe, expect, it, vi } from 'vitest';
import { dispatchWebhooksForEvents, invalidateOrgSubscriptionCache } from '../webhooks/dispatch.js';
import { noopLog } from './webhookSsrf.fixtures.js';

describe('dispatchWebhooksForEvents perf path', () => {
  afterEach(() => invalidateOrgSubscriptionCache('org_1'));

  function makePrisma(opts: { hasSubs: boolean }) {
    const createdRows: Array<{ subscriptionId: string; eventId: string; nextRetryAt: Date }> = [];
    const groupBy = vi.fn(async () =>
      opts.hasSubs ? [{ organizationId: 'org_1', _count: { _all: 1 } }] : []
    );
    const subFindMany = vi.fn(async () => [
      {
        id: 'sub_1',
        organizationId: 'org_1',
        url: 'https://good.example/hook',
        secret: 's',
        headers: {},
        eventTypeFilters: [],
      },
    ]);
    const createMany = vi.fn(async (args: { data: typeof createdRows }) => {
      createdRows.push(...args.data);
      return args.data.map((r, i) => ({
        id: `del_${i}`,
        subscriptionId: r.subscriptionId,
        eventId: r.eventId,
        activityId: null,
      }));
    });
    const prisma = {
      vehicle: { findMany: vi.fn(async () => [{ id: 'veh_1', organizationId: 'org_1' }]) },
      webhookSubscription: { groupBy, findMany: subFindMany },
      webhookDelivery: { createManyAndReturn: createMany },
    };
    return { prisma, groupBy, subFindMany, createMany, createdRows };
  }

  const events = [
    { id: 'evt_1', vehicleId: 'veh_1', type: 'TRIP_END', timestamp: new Date(), data: {} },
  ];

  it('short-circuits when the org has zero subscriptions (no sub query, no inserts)', async () => {
    const { prisma, groupBy, subFindMany, createMany } = makePrisma({ hasSubs: false });
    const dispatcher = { attemptDelivery: vi.fn() } as never;

    await dispatchWebhooksForEvents(prisma as never, noopLog, dispatcher, events);

    expect(groupBy).toHaveBeenCalledTimes(1);
    expect(subFindMany).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });

  it('uses createMany and sets nextRetryAt = now so the sweeper can recover', async () => {
    const { prisma, createMany, createdRows } = makePrisma({ hasSubs: true });
    const attemptDelivery = vi.fn(async () => {});

    await dispatchWebhooksForEvents(prisma as never, noopLog, { attemptDelivery } as never, events);

    expect(createMany).toHaveBeenCalledTimes(1);
    expect(createdRows).toHaveLength(1);
    expect(createdRows[0].nextRetryAt).toBeInstanceOf(Date);
    expect(attemptDelivery).toHaveBeenCalledTimes(1);
  });
});
