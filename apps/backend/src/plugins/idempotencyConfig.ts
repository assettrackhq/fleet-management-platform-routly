import type { IdempotencyStore } from '../services/idempotency/store.js';

export const DONE_TTL_SECONDS = 24 * 60 * 60;
// note: a request still running after five minutes loses its lock and a retry
// would run again. Nothing synchronous takes that long (long reports go through
// /v1/jobs), and a lock that outlives a crashed instance by minutes beats a day.
export const PENDING_TTL_SECONDS = 5 * 60;

/** Refusals that mean "not now": the same request may well succeed later. */
export const TRANSIENT_STATUSES = new Set([409, 423, 429]);

export interface IdempotencyPluginOptions {
  /** Injected by tests; the app's Redis otherwise. */
  store?: IdempotencyStore;
}

export interface Hold {
  key: string;
  token: string;
  fingerprint: string;
}
