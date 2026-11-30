import type { QueryClient } from '@tanstack/react-query';
import type { FleetLiveParams, FleetLiveResponse, LiveVehicle } from './api/fleet';
import { API_BASE_URL } from './api/transport';
import { DEMO_DRIFT_MS, driftDemoFleet, isDemoStream } from './fleetStreamDemo';
import { fleetLiveKeys } from './queryKeys';
import { parseList } from './urlState';

/** The socket's state, as the toolbar shows it. */
export type FleetStreamStatus = 'live' | 'connecting' | 'reconnecting' | 'offline';

interface FleetStreamVehicleMessage {
  type: 'vehicle';
  vehicle: LiveVehicle;
}

const RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000, 30000];

type StatusListener = (status: FleetStreamStatus) => void;

function streamUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const base = API_BASE_URL.startsWith('http')
    ? API_BASE_URL
    : `${window.location.origin}${API_BASE_URL}`;
  return `${base.replace(/^http/, 'ws')}/v1/fleet/stream`;
}

/**
 * One vehicle's delta, patched into every live snapshot in the cache.
 *
 * A query that names other vehicles ignores it; one filtered by status or
 * states drops a vehicle that holds none of them any more. A vehicle the snapshot never named is left
 * for the next snapshot — the socket cannot know the list it has not seen.
 */
export function applyFleetStreamMessage(queryClient: QueryClient, vehicle: LiveVehicle): void {
  const queries = queryClient.getQueryCache().findAll({ queryKey: fleetLiveKeys.all });
  for (const query of queries) {
    const params = (query.queryKey[2] ?? {}) as FleetLiveParams;
    queryClient.setQueryData<FleetLiveResponse>(query.queryKey, (old) =>
      patchSnapshot(old, params, vehicle)
    );
  }
}

function patchSnapshot(
  old: FleetLiveResponse | undefined,
  params: FleetLiveParams,
  vehicle: LiveVehicle
): FleetLiveResponse | undefined {
  if (!old || !Array.isArray(old.vehicles)) return old;
  if (params.vehicleIds?.length && !params.vehicleIds.includes(vehicle.id)) return old;
  const wanted = parseList(params.state);
  const leftState =
    wanted.length > 0 && !(vehicle.activeStates ?? []).some((state) => wanted.includes(state.slug));
  if ((params.status && params.status !== vehicle.status) || leftState) {
    const vehicles = old.vehicles.filter((row) => row.id !== vehicle.id);
    return vehicles.length === old.vehicles.length
      ? old
      : { ...old, vehicles, total: vehicles.length };
  }
  const index = old.vehicles.findIndex((row) => row.id === vehicle.id);
  if (index === -1) return old;
  const vehicles = [...old.vehicles];
  vehicles[index] = vehicle;
  return { ...old, vehicles };
}

class FleetStreamManager {
  private status: FleetStreamStatus = 'offline';
  private listeners = new Set<StatusListener>();
  private refs = 0;
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private demoTimer: ReturnType<typeof setInterval> | null = null;
  private failures = 0;
  private queryClient: QueryClient | null = null;

  get current(): FleetStreamStatus {
    return this.status;
  }

  /** Mounting components share one socket; the last one out closes it. */
  acquire(queryClient: QueryClient, listener: StatusListener): () => void {
    this.queryClient = queryClient;
    this.listeners.add(listener);
    listener(this.status);
    this.refs += 1;
    if (this.refs === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      this.refs = Math.max(0, this.refs - 1);
      if (this.refs === 0) this.stop();
    };
  }

  private setStatus(next: FleetStreamStatus): void {
    this.status = next;
    for (const listener of this.listeners) listener(next);
  }

  private start(): void {
    if (isDemoStream) {
      this.setStatus('live');
      this.demoTimer = setInterval(() => {
        if (this.queryClient) driftDemoFleet(this.queryClient);
      }, DEMO_DRIFT_MS);
      return;
    }
    if (typeof WebSocket === 'undefined') {
      this.setStatus('offline');
      return;
    }
    this.setStatus('connecting');
    this.connect();
  }

  private stop(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.demoTimer) clearInterval(this.demoTimer);
    this.reconnectTimer = null;
    this.demoTimer = null;
    this.failures = 0;
    if (this.socket) {
      const socket = this.socket;
      this.socket = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    }
    this.status = 'offline';
  }

  private connect(): void {
    const url = streamUrl();
    if (!url) {
      this.setStatus('offline');
      return;
    }
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.failures = 0;
      this.setStatus('live');
    };
    socket.onmessage = (event) => {
      if (this.socket !== socket || !this.queryClient) return;
      const message = parseMessage(event.data);
      if (message) applyFleetStreamMessage(this.queryClient, message.vehicle);
    };
    socket.onerror = () => {
      socket.close();
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.refs === 0) return;
    const delay = RECONNECT_DELAYS_MS[Math.min(this.failures, RECONNECT_DELAYS_MS.length - 1)];
    this.failures += 1;
    this.setStatus('reconnecting');
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }
}

function parseMessage(data: unknown): FleetStreamVehicleMessage | null {
  if (typeof data !== 'string') return null;
  try {
    const parsed = JSON.parse(data) as Partial<FleetStreamVehicleMessage>;
    if (parsed?.type === 'vehicle' && parsed.vehicle && typeof parsed.vehicle.id === 'string') {
      return parsed as FleetStreamVehicleMessage;
    }
    return null;
  } catch {
    return null;
  }
}

/** The shared socket. Components hold it through `useFleetStream`. */
export const fleetStream = new FleetStreamManager();
