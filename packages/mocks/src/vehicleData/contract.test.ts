import type { paths } from '@routly/sdk';
import { describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { vehicleMessages, vehicleSeries, vehicleState } from './index';

type VehicleStateResponse =
  paths['/v1/vehicles/{id}/state']['get']['responses'][200]['content']['application/json'];
type VehicleMessagesResponse =
  paths['/v1/vehicles/{id}/messages']['get']['responses'][200]['content']['application/json'];
type VehicleSeriesResponse =
  paths['/v1/vehicles/{id}/series']['get']['responses'][200]['content']['application/json'];

/** The «Data» tab fixtures against the contract, as `contract.test.ts` pins the rest. */
describe('vehicle data fixtures match the contract', () => {
  it('vehicle state, message log and series', () => {
    const now = new Date();
    const window = {
      from: new Date(now.getTime() - 3_600_000).toISOString(),
      to: now.toISOString(),
    };
    const vehicle = vehicles[0];

    const state: VehicleStateResponse = vehicleState(vehicle);
    expect(state.vehicleId).toBe(vehicle.id);

    const log = vehicleMessages(vehicle, { ...window, params: ['can.engine.rpm'] });
    if (!log.ok) throw new Error(log.error);
    const messages: VehicleMessagesResponse = log.body;
    expect(messages.params).toEqual(['can.engine.rpm']);

    const chart = vehicleSeries(vehicle, { ...window, keys: ['speed'] });
    if (!chart.ok) throw new Error(chart.error);
    const series: VehicleSeriesResponse = chart.body;
    expect(series.series[0].key).toBe('speed');
  });
});
