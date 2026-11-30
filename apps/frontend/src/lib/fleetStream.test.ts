// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FleetLiveResponse, LiveVehicle } from './api/fleet';
import { applyFleetStreamMessage, fleetStream } from './fleetStream';

// The relative `/api` a deployed app uses, not the origin the config gives
// the MSW-backed tests: the socket URL is built from the page's own origin.
vi.hoisted(() => vi.stubEnv('VITE_API_URL', ''));
afterAll(() => vi.unstubAllEnvs());

function vehicle(overrides: Partial<LiveVehicle> = {}): LiveVehicle {
  return {
    id: 'v1',
    name: 'Truck 1',
    plateNumber: 'ABC-1',
    group: null,
    driver: null,
    currentDriver: null,
    assetClass: 'POWERED',
    status: 'moving',
    lastSeen: '2026-10-07T10:00:00.000Z',
    position: { lat: 52.23, lon: 21.01, course: 90 },
    place: null,
    sensors: { speed: 62 },
    speedLimit: null,
    fuelTankVolume: null,
    lastEvent: null,
    ...overrides,
  } as LiveVehicle;
}

function snapshot(rows: LiveVehicle[]): FleetLiveResponse {
  return {
    generatedAt: '2026-10-07T10:00:00.000Z',
    sensors: [],
    states: [],
    vehicles: rows,
    total: rows.length,
    isTruncated: false,
  } as FleetLiveResponse;
}

function liveRows(queryClient: QueryClient, params: object = {}): LiveVehicle[] {
  return queryClient.getQueryData<FleetLiveResponse>(['fleet', 'live', params])?.vehicles ?? [];
}

describe('applyFleetStreamMessage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    queryClient.setQueryData(['fleet', 'live', {}], snapshot([vehicle()]));
  });

  it('replaces the vehicle in every live snapshot', () => {
    queryClient.setQueryData(['fleet', 'live', { groupId: 'g1' }], snapshot([vehicle()]));

    applyFleetStreamMessage(
      queryClient,
      vehicle({ position: { lat: 52.3, lon: 21.1, course: 91 } })
    );

    for (const params of [{}, { groupId: 'g1' }]) {
      expect(liveRows(queryClient, params)[0].position).toEqual({
        lat: 52.3,
        lon: 21.1,
        course: 91,
      });
    }
  });

  it('leaves a snapshot alone when it never named the vehicle', () => {
    applyFleetStreamMessage(queryClient, vehicle({ id: 'v9' }));
    expect(liveRows(queryClient)).toHaveLength(1);
    expect(liveRows(queryClient)[0].id).toBe('v1');
  });

  it('ignores a query that asks for other vehicles', () => {
    queryClient.setQueryData(['fleet', 'live', { vehicleIds: ['v2'] }], snapshot([vehicle()]));
    applyFleetStreamMessage(queryClient, vehicle({ id: 'v1', status: 'parked' }));
    expect(liveRows(queryClient, { vehicleIds: ['v2'] })[0].status).toBe('moving');
  });

  it('drops a vehicle that drove out of a status filter', () => {
    queryClient.setQueryData(['fleet', 'live', { status: 'moving' }], snapshot([vehicle()]));
    applyFleetStreamMessage(queryClient, vehicle({ status: 'parked' }));
    expect(liveRows(queryClient, { status: 'moving' })).toHaveLength(0);
  });

  it('drops a vehicle that left a state filter, and keeps one still in it', () => {
    const door = {
      slug: 'door-open',
      name: 'Door open',
      since: null,
      color: 'event-orange',
      icon: null,
      priority: 40,
      showOnMap: true,
      showInUnitList: true,
    };
    const params = { state: 'door-open' };
    queryClient.setQueryData(['fleet', 'live', params], snapshot([vehicle()]));
    applyFleetStreamMessage(queryClient, vehicle({ activeStates: [door], speedLimit: 50 }));
    expect(liveRows(queryClient, params)[0].speedLimit).toBe(50);
    applyFleetStreamMessage(queryClient, vehicle({ activeStates: [] }));
    expect(liveRows(queryClient, params)).toHaveLength(0);
  });

  it('keeps a vehicle holding any of several filtered states', () => {
    const moving = {
      slug: 'moving',
      name: 'Moving',
      since: null,
      color: 'event-green',
      icon: null,
      priority: 10,
      showOnMap: true,
      showInUnitList: true,
    };
    const params = { state: 'door-open,moving' };
    queryClient.setQueryData(['fleet', 'live', params], snapshot([vehicle()]));
    applyFleetStreamMessage(queryClient, vehicle({ activeStates: [moving], speedLimit: 70 }));
    expect(liveRows(queryClient, params)[0].speedLimit).toBe(70);
    applyFleetStreamMessage(queryClient, vehicle({ activeStates: [] }));
    expect(liveRows(queryClient, params)).toHaveLength(0);
  });
});

class FakeSocket {
  static instances: FakeSocket[] = [];
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 3;

  url: string;
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeSocket.instances.push(this);
  }

  close(): void {
    this.readyState = FakeSocket.CLOSED;
    this.onclose?.();
  }
}

describe('fleetStream', () => {
  beforeEach(() => {
    FakeSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('streams deltas into the cache and heals with backoff', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['fleet', 'live', {}], snapshot([vehicle()]));
    const seen: string[] = [];
    const release = fleetStream.acquire(queryClient, (status) => {
      seen.push(status);
    });

    expect(seen).toEqual(['offline', 'connecting']);
    const socket = FakeSocket.instances.at(-1);
    expect(socket?.url).toBe('ws://localhost:3000/api/v1/fleet/stream');

    socket!.readyState = FakeSocket.OPEN;
    socket!.onopen!();
    expect(seen.at(-1)).toBe('live');

    socket!.onmessage!({
      data: JSON.stringify({ type: 'vehicle', vehicle: vehicle({ status: 'parked' }) }),
    });
    expect(liveRows(queryClient)[0].status).toBe('parked');

    socket!.onclose!();
    expect(seen.at(-1)).toBe('reconnecting');

    vi.advanceTimersByTime(1000);
    expect(FakeSocket.instances).toHaveLength(2);

    release();
    expect(FakeSocket.instances).toHaveLength(2);
  });
});
