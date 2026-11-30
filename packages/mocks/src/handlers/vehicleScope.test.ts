import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { driverAssignments } from '../activity';
import { vehicles } from '../data';
import { server } from '../node.js';
import { getVehicleEvents } from '../planEvents';

const events = getVehicleEvents();

import { plans, records } from './maintenance/data';

/**
 * One vehicle's page asks every list for one vehicle. The demo used to ignore
 * the filter, so every page showed the first vehicle's live state and history —
 * a trailer with 53 L in its tank and the ignition on.
 */

const get = async <T>(path: string): Promise<{ status: number; body: T }> => {
  const response = await fetch(`http://demo.test/api${path}`);
  return { status: response.status, body: (await response.json()) as T };
};

const trailer = vehicles.find((vehicle) => vehicle.assetClass === 'UNPOWERED');
const truck = vehicles[1];
if (!trailer) throw new Error('the demo fleet has no trailer');

interface Live {
  sensors: { key: string }[];
  vehicles: { id: string; sensors: Record<string, unknown> }[];
}
interface Page<T> {
  data: T[];
}
interface Interval {
  vehicleId: string;
  type: string;
  begin: string;
  end: string | null;
}

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('the demo answers for the vehicle asked about', () => {
  it('narrows the live board to the vehicles named, comma-separated or repeated', async () => {
    const one = await get<Live>(`/v1/fleet/live?vehicleIds=${truck.id}`);
    expect(one.body.vehicles.map((row) => row.id)).toEqual([truck.id]);

    const two = await get<Live>(`/v1/fleet/live?vehicleIds=${truck.id}&vehicleIds=${trailer.id}`);
    const commas = await get<Live>(`/v1/fleet/live?vehicleIds=${truck.id},${trailer.id}`);
    expect(two.body.vehicles.map((row) => row.id).sort()).toEqual([truck.id, trailer.id].sort());
    expect(commas.body.vehicles).toHaveLength(2);
  });

  it('gives a trailer no ignition and no fuel, and offers no column for them', async () => {
    const { body } = await get<Live>(`/v1/fleet/live?vehicleIds=${trailer.id}`);

    expect(body.vehicles[0].sensors.ignition).toBeNull();
    expect(body.vehicles[0].sensors.fuelLevel).toBeNull();
    expect(body.sensors.map((channel) => channel.key)).not.toContain('ignition');
    expect(body.sensors.map((channel) => channel.key)).not.toContain('fuelLevel');
  });

  it('answers a trailer zero engine hours, as the API does for an engine never on', async () => {
    const { body } = await get<{ engineHours: number }>(`/v1/vehicles/${trailer.id}/accumulators`);
    expect(body.engineHours).toBe(0);
  });

  it('filters activities by vehicle and by overlap with the window', async () => {
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 6 * 3_600_000).toISOString();
    const { body } = await get<Page<Interval>>(
      `/v1/activities?vehicleId=${truck.id}&from=${from}&to=${to}&limit=200`
    );

    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data.every((row) => row.vehicleId === truck.id)).toBe(true);
    for (const row of body.data) {
      expect(row.begin <= to).toBe(true);
      if (row.end !== null) expect(row.end >= from).toBe(true);
    }
  });

  it('never has a trailer idling', async () => {
    for (const vehicle of vehicles.filter((v) => v.assetClass === 'UNPOWERED')) {
      const { body } = await get<Page<Interval>>(
        `/v1/activities?vehicleId=${vehicle.id}&limit=200`
      );
      expect(body.data.map((row) => row.type)).not.toContain('idle');
    }
  });

  it('filters driver assignments by vehicle', async () => {
    const vehicleId = driverAssignments[0].vehicleId;
    const { body } = await get<Page<{ vehicleId: string }>>(
      `/v1/driver-assignments?vehicleId=${vehicleId}`
    );
    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data.every((row) => row.vehicleId === vehicleId)).toBe(true);
  });

  it('filters maintenance plans and records by vehicle', async () => {
    const vehicleId = plans[0].vehicleId;
    const ownRecords = records.filter((record) => record.vehicleId === vehicleId).length;
    const planList = await get<Page<{ vehicleId: string }>>(
      `/v1/maintenance/plans?vehicleId=${vehicleId}`
    );
    const recordList = await get<Page<{ vehicleId: string }>>(
      `/v1/maintenance/records?vehicleId=${vehicleId}`
    );

    expect(planList.body.data.length).toBeLessThan(plans.length);
    expect(planList.body.data.every((row) => row.vehicleId === vehicleId)).toBe(true);
    expect(recordList.body.data).toHaveLength(ownRecords);
    expect(recordList.body.data.every((row) => row.vehicleId === vehicleId)).toBe(true);
  });

  it('refuses a fuel series without a vehicle and answers empty for an unknown one', async () => {
    const missing = await get<{ status: number }>('/v1/fuel/timeseries');
    expect(missing.status).toBe(400);

    const unknown = await get<{ vehicleId: string; rows: unknown[] }>(
      '/v1/fuel/timeseries?vehicleId=nobody'
    );
    expect(unknown.body.vehicleId).toBe('nobody');
    expect(unknown.body.rows).toEqual([]);
  });

  it('bounds one vehicle’s events by the period asked for', async () => {
    const own = events
      .filter((event) => event.vehicleId === truck.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const from = own[Math.floor(own.length / 2)].timestamp;
    const { body } = await get<Page<{ timestamp: string }>>(
      `/v1/vehicles/${truck.id}/events?from=${from}&limit=100`
    );

    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data.length).toBeLessThan(own.length);
    expect(body.data.every((event) => event.timestamp >= from)).toBe(true);
  });

  it('refuses more events per page than the API allows', async () => {
    const { status } = await get(`/v1/vehicles/${truck.id}/events?limit=200`);
    expect(status).toBe(400);
  });

  it('reads a bare date as the whole of that day', async () => {
    const last = events
      .filter((event) => event.vehicleId === truck.id)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    const day = last.timestamp.slice(0, 10);
    const { body } = await get<Page<{ timestamp: string }>>(
      `/v1/events?vehicleId=${truck.id}&from=${day}&to=${day}&limit=100`
    );

    expect(body.data.map((event) => event.timestamp)).toContain(last.timestamp);
  });
});
