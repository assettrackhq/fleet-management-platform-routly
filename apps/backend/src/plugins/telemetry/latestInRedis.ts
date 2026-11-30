import type { FastifyBaseLogger } from 'fastify';
import type { TelemetryRow, TelemetryStore } from 'fleet-telematics-store';
import type Redis from 'ioredis';
import type { NormalizedMessage } from '../../types/index.js';
import { messageToRow } from './messageRow.js';

/**
 * Each device's newest point, kept in Redis as `latest:{ident}`.
 *
 * The live map, the vehicle list and the offline and connectivity monitors ask
 * for the latest position of every vehicle on a timer, and each ask was a
 * query over the whole telemetry store: ClickHouse every minute per monitor.
 * Ingest already holds the newest point of every device it stores, so it leaves
 * it here, and readers take it from here and go to the store only for a device
 * Redis has not seen (a restart, a flush, a device that last reported before
 * the key's lifetime) — and put what they find back.
 *
 * A string holding `{ at, row }` rather than a hash: the value is read and
 * replaced whole, and one GET per device is the same cost as an HGETALL.
 */

/** As long as telemetry is kept, so a quiet device is still answered from here. */
const TTL_SECONDS = 90 * 24 * 60 * 60;

const keyOf = (ident: string) => `latest:${ident}`;

interface Stored {
  /** The point's time in ms, for "is this newer than what is there". */
  at: number;
  row: TelemetryRow;
}

function parse(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Stored;
  } catch {
    return null;
  }
}

function rowOf(message: NormalizedMessage): TelemetryRow {
  const { sensors: _sensors, ...row } = messageToRow(message);
  // ISO with a zone, so a reader needs no guess about which one.
  return { ...row, timestamp: message.timestamp.toISOString() } as unknown as TelemetryRow;
}

export function withLatestInRedis(
  store: TelemetryStore,
  redis: Redis,
  log: FastifyBaseLogger
): TelemetryStore {
  /** The newest point per ident in a batch, and only where it beats what Redis holds. */
  async function remember(messages: NormalizedMessage[]): Promise<void> {
    const newest = new Map<string, NormalizedMessage>();
    for (const message of messages) {
      const ident = message.ident?.trim();
      if (!ident) continue;
      const held = newest.get(ident);
      if (!held || message.timestamp > held.timestamp) newest.set(ident, message);
    }
    if (newest.size === 0) return;

    const idents = [...newest.keys()];
    const current = await redis.mget(...idents.map(keyOf));
    const pipeline = redis.pipeline();
    idents.forEach((ident, i) => {
      const message = newest.get(ident)!;
      const at = message.timestamp.getTime();
      const held = parse(current[i]);
      if (held && held.at >= at) return;
      const value: Stored = { at, row: rowOf(message) };
      pipeline.set(keyOf(ident), JSON.stringify(value), 'EX', TTL_SECONDS);
    });
    await pipeline.exec();
  }

  async function latest(idents: string[]): Promise<Map<string, TelemetryRow>> {
    const found = new Map<string, TelemetryRow>();
    const wanted = [...new Set(idents.map((ident) => ident.trim()).filter(Boolean))];
    if (wanted.length === 0) return found;

    try {
      const values = await redis.mget(...wanted.map(keyOf));
      wanted.forEach((ident, i) => {
        const stored = parse(values[i]);
        if (stored) found.set(ident, stored.row);
      });
    } catch (error) {
      log.warn({ err: error }, 'Latest positions unavailable from Redis; reading the store');
    }

    const missing = wanted.filter((ident) => !found.has(ident));
    if (missing.length === 0) return found;
    const fromStore = await store.getLatestPositionsByIdentBulk(missing);
    if (fromStore.size === 0) return found;

    const pipeline = redis.pipeline();
    for (const [ident, row] of fromStore) {
      found.set(ident, row);
      const at = new Date(row.timestamp).getTime();
      // NX: a newer point ingest wrote meanwhile is not overwritten.
      if (Number.isFinite(at)) {
        pipeline.set(
          keyOf(ident),
          JSON.stringify({ at, row } satisfies Stored),
          'EX',
          TTL_SECONDS,
          'NX'
        );
      }
    }
    try {
      await pipeline.exec();
    } catch (error) {
      log.warn({ err: error }, 'Could not cache latest positions');
    }
    return found;
  }

  return {
    ...store,
    async insertBatch(messages: NormalizedMessage[]) {
      await store.insertBatch(messages);
      // The points are stored; a failure here leaves Redis behind, and readers
      // fall back to the store for what it lacks, so it is a warning.
      try {
        await remember(messages);
      } catch (error) {
        log.warn({ err: error }, 'Could not record latest positions in Redis');
      }
    },
    getLatestPositionsByIdentBulk: latest,
    async getLatestPositionByIdent(ident: string) {
      return (await latest([ident])).get(ident.trim()) ?? null;
    },
  };
}
