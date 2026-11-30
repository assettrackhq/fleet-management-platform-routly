import './frozenNow';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getAlerts } from '../live';
import { server } from '../node.js';

beforeAll(() => server.listen());
afterAll(() => server.close());

/** The alerts screen links every row to its event; the demo must serve that event. */
describe('demo alerts and their events', () => {
  it('opens every alert’s event through the event-detail handler', async () => {
    const alerts = getAlerts();
    expect(alerts.length).toBeGreaterThan(0);
    for (const alert of alerts) {
      const response = await fetch(`http://demo.test/api/v1/events/${alert.eventId}`);
      expect(response.status, `alert ${alert.id} → event ${alert.eventId}`).toBe(200);
      const event = (await response.json()) as { vehicleId: string; type: string };
      expect(event.vehicleId).toBe(alert.vehicleId);
      expect(event.type).toBe(alert.type);
    }
  });
});
