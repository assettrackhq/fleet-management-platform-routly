import type { FastifyInstance } from 'fastify';
import { expect } from 'vitest';

/** What the unit sensor integration tests share: the app and who calls it. */
export interface SensorHarness {
  app: FastifyInstance;
  orgId: string;
  userId: string;
}

export function sensorCall(
  h: SensorHarness,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  role = 'MANAGER',
  payload?: object
) {
  return h.app.inject({
    method,
    url,
    payload,
    headers: { 'x-test-org-id': h.orgId, 'x-test-user-id': h.userId, 'x-test-role': role },
  });
}

/**
 * Posts one message through the real Flespi webhook and returns what was
 * stored for it, position and time left out.
 */
export async function sensorIngest(
  h: SensorHarness,
  message: { secret: string; ident: string; timestamp: number; params: Record<string, unknown> }
) {
  const { secret, ident, timestamp, params } = message;
  const res = await h.app.inject({
    method: 'POST',
    url: '/webhook/flespi',
    headers: { 'x-webhook-secret': secret },
    payload: [
      {
        ident,
        timestamp,
        // Moved, so each point is distinct.
        'position.latitude': 52.2 + (timestamp % 1000) / 100,
        'position.longitude': 21,
        ...params,
      },
    ],
  });
  expect(res.statusCode, res.body).toBe(200);
  const at = new Date(timestamp * 1000);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const rows = await h.app.telemetry.getMessagesByIdent(ident, at, new Date(at.getTime() + 1), {
      limit: 1,
    });
    if (rows.length > 0) {
      const { timestamp: _t, lat: _lat, lon: _lon, ...values } = rows[0];
      return values;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`message at ${timestamp} was not stored`);
}
