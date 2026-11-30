import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportToCsv } from '../exporters.js';
import type { EventsReport } from '../reports/types.js';
import { dispatchWebhooksForEvents, invalidateOrgSubscriptionCache } from '../webhooks/dispatch.js';
import type { WebhookEventPayload } from '../webhooks/types.js';

/** Captured sensor values (#267) leave with the event wherever its data does. */

const sensorValues = {
  fuel_level: { value: 41.2, unit: 'L' },
  door: { value: 1, unit: null },
};

const noopLog = {
  warn: () => {},
  error: () => {},
  info: () => {},
  debug: () => {},
} as unknown as import('fastify').FastifyBaseLogger;

describe('webhook payload', () => {
  afterEach(() => invalidateOrgSubscriptionCache('org_1'));

  it('carries the captured sensor values in data', async () => {
    const created: Array<{ subscriptionId: string; eventId: string }> = [];
    const prisma = {
      vehicle: { findMany: vi.fn(async () => [{ id: 'veh_1', organizationId: 'org_1' }]) },
      webhookSubscription: {
        groupBy: vi.fn(async () => [{ organizationId: 'org_1', _count: { _all: 1 } }]),
        findMany: vi.fn(async () => [
          {
            id: 'sub_1',
            organizationId: 'org_1',
            url: 'https://good.example/hook',
            secret: 's',
            headers: {},
            eventTypeFilters: [],
          },
        ]),
      },
      webhookDelivery: {
        createManyAndReturn: vi.fn(async (args: { data: typeof created }) => {
          created.push(...args.data);
          return args.data.map((row, i) => ({ id: `del_${i}`, activityId: null, ...row }));
        }),
      },
    };
    const attemptDelivery = vi.fn(async () => {});
    const event = {
      id: 'evt_1',
      vehicleId: 'veh_1',
      type: 'HARSH-STOP',
      timestamp: new Date('2026-10-20T10:00:00Z'),
      data: { severity: 'MEDIUM', sensorValues },
    };

    await dispatchWebhooksForEvents(prisma as never, noopLog, { attemptDelivery } as never, [
      event,
    ]);

    const payload = (attemptDelivery.mock.calls[0] as unknown[])[2] as WebhookEventPayload;
    expect(payload.data.sensorValues).toEqual(sensorValues);
  });
});

describe('events report export', () => {
  const report: EventsReport = {
    type: 'EVENTS',
    config: {
      reportType: 'EVENTS',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: [],
      from: new Date('2026-10-01T00:00:00Z'),
      to: new Date('2026-10-20T00:00:00Z'),
    },
    rows: [
      {
        id: 'evt_1',
        vehicleId: 'veh_1',
        vehicleName: 'Van 1',
        plateNumber: 'AB 123',
        eventType: 'HARSH-STOP',
        timestamp: new Date('2026-10-20T10:00:00Z'),
        data: { sensorValues },
      },
      {
        id: 'evt_2',
        vehicleId: 'veh_1',
        vehicleName: 'Van 1',
        plateNumber: 'AB 123',
        eventType: 'TRIP_END',
        timestamp: new Date('2026-10-20T09:00:00Z'),
        data: {},
      },
    ],
    totalCount: 2,
    generatedAt: new Date('2026-10-20T11:00:00Z'),
  };

  it('adds a column per captured sensor, empty for events that captured none', () => {
    const [header, first, second] = exportToCsv(report).split('\n');
    expect(header).toContain('"Fuel level (L)";"Door"');
    expect(first.endsWith('"41.2";"1"')).toBe(true);
    expect(second.endsWith('"";""')).toBe(true);
  });
});
