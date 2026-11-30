import { fixtureUuid } from '../fixtureUuid';
import { faker } from '../seeded';
import { iso } from './primitives';

/** Two outbound webhook subscriptions, so the Integrations page has something to show. */

/**
 * Two outbound webhooks, so the Integrations page shows the shape of the
 * feature: which events go where, one subscription paused, secrets masked as
 * the API masks them.
 */
export const webhookSubscriptions = [
  {
    id: fixtureUuid('wh_dispatch'),
    url: 'https://hooks.acme-logistics.example/routly/dispatch',
    isEnabled: true,
    eventTypeFilters: ['TRIP_START', 'TRIP_END', 'GEOFENCE_ENTER', 'GEOFENCE_EXIT'],
    headers: { 'X-Acme-Source': 'routly' },
    secretMasked: 'whsec_••••••••••••4f2a',
    createdAt: iso(faker.date.recent({ days: 40 })),
    updatedAt: iso(faker.date.recent({ days: 3 })),
  },
  {
    id: fixtureUuid('wh_safety'),
    url: 'https://safety.acme-logistics.example/incidents',
    isEnabled: false,
    eventTypeFilters: ['HARSH_BRAKING', 'HARSH_ACCELERATION', 'SPEEDING_START'],
    headers: {},
    secretMasked: 'whsec_••••••••••••9b17',
    createdAt: iso(faker.date.recent({ days: 12 })),
    updatedAt: iso(faker.date.recent({ days: 12 })),
  },
];

/**
 * The dispatch webhook's delivery log, newest first: enough rows for the drawer
 * to need a second page, a few of them failed or still retrying.
 */
export const dispatchDeliveries = Array.from({ length: 70 }, (_, i) => {
  const createdAt = new Date(Date.now() - i * 7 * 60_000);
  const status = i % 17 === 5 ? 'FAILED' : i === 0 ? 'PENDING' : 'DELIVERED';
  return {
    id: fixtureUuid(`wh_delivery_${i}`),
    eventId: fixtureUuid(`wh_event_${i}`),
    status,
    statusCode: status === 'DELIVERED' ? 200 : status === 'FAILED' ? 502 : null,
    failureReason: status === 'FAILED' ? 'HTTP 502' : null,
    attemptCount: status === 'FAILED' ? 3 : status === 'PENDING' ? 0 : 1,
    nextRetryAt: null,
    lastAttemptAt: status === 'PENDING' ? null : iso(createdAt),
    createdAt: iso(createdAt),
  };
});
