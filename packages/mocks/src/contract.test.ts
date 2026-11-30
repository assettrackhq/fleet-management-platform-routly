import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  type AccumulatorsResponse,
  type ActivitiesResponse,
  type ActivitySummaryResponse,
  type AlertsResponse,
  type DriverAssignmentsResponse,
  type DriversResponse,
  type FleetLiveResponse,
  type FleetSummaryResponse,
  fail,
  type KpiBoardResponse,
  present,
  type TripDetailResponse,
  type VehicleDetailResponse,
  type VehicleListResponse,
  type VehicleTrackResponse,
} from './contractSupport';
import { listOf } from './handlers/sensorRows';
import {
  accumulators,
  activities,
  activitySummary,
  driverAssignments,
  drivers,
  events,
  fleetLive,
  fleetSummary,
  getAlerts,
  kpiCards,
  kpiLayout,
  logbook,
  makeTrack,
  tripDetail,
  vehicleDevice,
  vehicles,
} from './index.js';

/**
 * The demo fixtures against the contract.
 * The mock handlers end in wildcards: an endpoint whose shape has drifted
 * does not fail, it renders blank rows. These pins fail the suite instead —
 * the type assertions at compile time, the spot checks at runtime.
 */
describe('demo fixtures match the contract', () => {
  it('fleet live', () => {
    const live = fleetLive();
    expectTypeOf(live).toMatchTypeOf<FleetLiveResponse>();
    expect(live.vehicles.length).toBeGreaterThan(0);
    expect(live.vehicles[0].place).toBeDefined();
  });

  it('alerts', () => {
    const alerts = getAlerts();
    expectTypeOf(alerts).toMatchTypeOf<AlertsResponse['data']>();
    expect(alerts.length).toBeGreaterThan(0);
  });

  it('kpi board', () => {
    const board: KpiBoardResponse = { data: kpiCards, layout: kpiLayout };
    expect(board.data.length).toBeGreaterThan(0);
  });

  it('activities', () => {
    expectTypeOf(activities).toMatchTypeOf<ActivitiesResponse['data']>();
    const summary: ActivitySummaryResponse = activitySummary();
    expect(summary.total).toBeGreaterThanOrEqual(0);
  });

  it('driver assignments', () => {
    expectTypeOf(driverAssignments).toMatchTypeOf<DriverAssignmentsResponse['data']>();
  });

  it('accumulators', () => {
    const acc: AccumulatorsResponse = accumulators('veh_demo');
    expect(typeof acc.odometerKm).toBe('number');
  });

  it('vehicles list', () => {
    // The list position is the narrow shape: no mileage (the detail has it).
    // Rebuilt field by field, like handlers/fleet.ts, so the pin fails when
    // the fixture drifts from what the list route actually sends.
    const rows: VehicleListResponse['data'] = vehicles.map((v) => ({
      ...v,
      deviceType: vehicleDevice(v).type,
      sensorCount: listOf(v).length,
      lastPosition: v.lastPosition
        ? {
            lat: v.lastPosition.lat,
            lon: v.lastPosition.lon,
            speed: v.lastPosition.speed,
            course: present(v.lastPosition.course, 'course'),
            timestamp: v.lastPosition.timestamp,
            ignition: v.lastPosition.ignition,
            fuelLevel: present(v.lastPosition.fuelLevel, 'fuelLevel'),
          }
        : null,
      todayStats: {
        ...present(v.todayStats, 'todayStats'),
        fuelUsed: present(v.todayStats?.fuelUsed, 'fuelUsed'),
      },
    }));
    expect(rows.length).toBeGreaterThan(0);
  });

  it('vehicle detail', () => {
    // A powered vehicle: trailers report no fuel, and the detail position
    // carries the raw fuel level, which is a number for them.
    const vehicle = present(
      vehicles.find((v) => v.lastPosition?.fuelLevel != null),
      'vehicle with fuelLevel'
    );
    const position = present(vehicle.lastPosition, 'lastPosition');
    if (position === null) throw new Error('detail vehicle without position');
    // Selected for a present fuel level above; a null here means the
    // fixture changed shape, and the pin must fail, not adapt.
    const fuelLevel = position.fuelLevel ?? fail('detail fuelLevel');
    const mileage = position.mileage ?? fail('detail mileage');
    const stats = present(vehicle.todayStats, 'todayStats');
    const detail: VehicleDetailResponse = {
      ...vehicle,
      lastPosition: {
        ...position,
        course: present(position.course, 'course'),
        fuelLevel,
        mileage,
      },
      todayStats: { ...stats, fuelUsed: present(stats.fuelUsed, 'fuelUsed') },
      recentEvents: events.filter((e) => e.vehicleId === vehicle.id).slice(0, 10),
      device: vehicleDevice(vehicle),
      createdBy: null,
    };
    expect(detail.recentEvents.length).toBeGreaterThanOrEqual(0);
  });

  it('fleet summary and track', () => {
    const summary: FleetSummaryResponse = fleetSummary();
    expect(summary.total).toBeGreaterThan(0);
    const track: VehicleTrackResponse = makeTrack(vehicles[0].id);
    expect(track.count).toBe(track.points.length);
    expect(track.points[0].course).toBeDefined();
  });

  it('trip detail and drivers', () => {
    const detail = tripDetail(logbook[0].id);
    if (!detail) throw new Error(`no detail for ${logbook[0].id}`);
    const typed: TripDetailResponse = detail;
    expect(typed.track.length).toBeGreaterThan(0);
    const rows: DriversResponse['data'] = drivers.map((d) => ({
      ...d,
      vehicleCount: vehicles.filter((v) => v.driverId === d.id).length,
    }));
    expect(rows.length).toBeGreaterThan(0);
  });

  it('current driver follows the open interval, then the static pairing', async () => {
    const { currentDriverByVehicle } = await import('./activity.js');
    const byVehicle = currentDriverByVehicle();

    // The type the API serves on live rows; undefined is an id the map lacks.
    expectTypeOf(byVehicle.get(vehicles[0].id)).toMatchTypeOf<
      FleetLiveResponse['vehicles'][number]['currentDriver'] | undefined
    >();

    for (const row of driverAssignments.filter((a) => a.endedAt === null)) {
      expect(byVehicle.get(row.vehicleId)).toEqual({
        id: row.driverId,
        name: row.Driver.name,
        since: row.startedAt,
        source: row.source,
      });
    }

    const driverless = present(
      vehicles.find((v) => !v.driver && !driverAssignments.some((a) => a.vehicleId === v.id)),
      'driverless vehicle'
    );
    expect(byVehicle.get(driverless.id)).toBeNull();

    // The live board serves the same answer.
    const live = fleetLive();
    for (const row of live.vehicles) {
      expect(row.currentDriver).toEqual(byVehicle.get(row.id) ?? null);
    }
  });
});
