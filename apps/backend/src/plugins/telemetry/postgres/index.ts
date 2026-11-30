import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import type { TelemetryStore } from 'fleet-telematics-store';
import type { NormalizedMessage } from '../../../types/index.js';
import { fuelBucketKey } from '../fuelBucketKey.js';
import { messageToRow } from '../messageRow.js';
import { getDeviceActivity } from './deviceActivity.js';
import { queryFuelBucketsPg } from './fuelBuckets.js';
import { insertBatchWithRollup } from './insert.js';
import { getIntervalStatsByIdent } from './intervalStats.js';
import { getMessagesByIdent, getSeriesByIdent } from './messages.js';
import { getLatestPositionByIdent, getLatestPositionsByIdentBulk, getRange } from './positions.js';
import { getStatsByIdent, getStatsByIdentBulk } from './stats.js';
import { getTrackByIdent } from './track.js';

/**
 * Postgres-backed TelemetryStore — the storage backend that lets a small
 * fleet run Routly without standing up ClickHouse.
 *
 * Implements exactly the same interface as the ClickHouse service and returns
 * the same row shapes, so every route, calculator and report is unaware of
 * which backend is active. Selected with TELEMETRY_BACKEND=postgres.
 *
 * Trade-off, stated plainly: Postgres has no columnar compression, no
 * partition-level TTL and no materialised rollups. It is the right choice for
 * modest fleets and short retention; ClickHouse remains the answer at scale.
 */
export function createPostgresTelemetryStore(
  prisma: PrismaClient,
  logger: FastifyBaseLogger
): TelemetryStore {
  return {
    async insert(message: NormalizedMessage): Promise<void> {
      await insertBatchWithRollup(prisma, [message]);
    },

    async insertBatch(messages: NormalizedMessage[]): Promise<void> {
      if (messages.length === 0) return;

      // ON CONFLICT DO NOTHING on the (ident, timestamp) key makes a redelivered
      // webhook batch idempotent, for the rollup as well as the points.
      await insertBatchWithRollup(prisma, messages);

      logger.debug({ count: messages.length }, 'Inserted telemetry batch (postgres)');
    },

    messageToRow,
    getDeviceActivity: (days, filter) => getDeviceActivity(prisma, days, filter),
    getFuelBuckets: (idents, from, to, bucket) =>
      queryFuelBucketsPg(prisma, idents, from, to, bucket),
    fuelBucketKey: (day, bucket) => fuelBucketKey(day, bucket, false),

    async getLatestPositionByIdent(ident: string) {
      return getLatestPositionByIdent(prisma, ident);
    },

    async getLatestPositionsByIdentBulk(idents: string[]) {
      return getLatestPositionsByIdentBulk(prisma, idents);
    },

    async getRange(ident: string, from: Date, to: Date, limit?: number) {
      return getRange(prisma, ident, from, to, limit);
    },

    async getMessagesByIdent(ident, from, to, query) {
      return getMessagesByIdent(prisma, ident, from, to, query);
    },

    async getSeriesByIdent(ident, sources, from, to, bucketSeconds) {
      return getSeriesByIdent(prisma, ident, sources, from, to, bucketSeconds);
    },

    async getIntervalStatsByIdent(windows) {
      return getIntervalStatsByIdent(prisma, windows);
    },

    async getStatsByIdent(ident: string, from: Date, to: Date) {
      return getStatsByIdent(prisma, ident, from, to);
    },

    async getStatsByIdentBulk(idents: string[], from: Date, to: Date) {
      return getStatsByIdentBulk(prisma, idents, from, to);
    },

    async getTrackByIdent(ident: string, from: Date, to: Date, options = {}) {
      return getTrackByIdent(prisma, ident, from, to, options);
    },
  };
}
