/** Shape of the JSON body POSTed to a customer webhook endpoint. */
export interface WebhookEventPayload {
  id: string;
  type: string;
  vehicleId: string;
  timestamp: string;
  data: Record<string, unknown>;
  organizationId: string;
}

/** Minimal subscription shape the dispatcher needs to deliver an event. */
export interface DeliverableSubscription {
  id: string;
  organizationId: string;
  url: string;
  secret: string;
  headers: Record<string, string>;
}

/** Tunables for the dispatcher / retry behaviour. */
export interface WebhookDispatcherConfig {
  /** Per-request timeout in ms (default 10_000). */
  requestTimeoutMs: number;
  /** Max delivery attempts before a delivery is dead-lettered (default 6). */
  maxAttempts: number;
  /** Backoff cap in minutes (default 60). */
  backoffCapMinutes: number;
}

export const DEFAULT_DISPATCHER_CONFIG: WebhookDispatcherConfig = {
  requestTimeoutMs: 10_000,
  maxAttempts: 6,
  backoffCapMinutes: 60,
};

/** Injectable fetch implementation (lets tests stub the network). */
export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  }
) => Promise<{ status: number; text: () => Promise<string> }>;
