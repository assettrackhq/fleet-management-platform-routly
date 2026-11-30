import type { FastifyInstance } from 'fastify';
import { AnalysisProfileService } from '../../analysis-config/AnalysisProfileService.js';
import { resolveIdentWindows } from '../../devices/identWindows.js';
import { BUILTIN_CALCULATORS } from './builtins.js';
import { IntervalEngine } from './IntervalEngine.js';
import { rowsToMessages } from './replayMessages.js';

export interface BackfillRequest {
  vehicleId: string;
  from: Date;
  to: Date;
}

export interface BackfillResult {
  messagesReplayed: number;
  intervalsWritten: number;
  /** Rows removed before the replay, so the range is not doubled. */
  intervalsReplaced: number;
}

/** ClickHouse answers a week; a wider range is a request for nothing. */
const MAX_RANGE_DAYS = 7;

/**
 * Replays a vehicle's telemetry through its current calculators.
 *
 * What a configuration change needs and streaming cannot give: the engine is
 * forward-only, so a threshold edited today does not reach yesterday. Rather
 * than recompute everything automatically — which flespi does and which makes a
 * fleet's history move under it without anyone asking — this is explicit, one
 * vehicle and one range at a time.
 *
 * Bounded by what storage can answer. Raw telemetry is on a seven-day TTL, so a
 * request for last month is a request for an empty range: it would delete the
 * intervals that are there and replace them with nothing. Refused rather than
 * obeyed.
 */
export class IntervalBackfill {
  constructor(private readonly fastify: FastifyInstance) {}

  async run(request: BackfillRequest): Promise<BackfillResult> {
    const days = (request.to.getTime() - request.from.getTime()) / 86_400_000;
    if (days <= 0) throw new Error('The range ends before it begins');
    if (days > MAX_RANGE_DAYS) {
      throw new Error(
        `Raw telemetry is kept for ${MAX_RANGE_DAYS} days; a wider range would replace ` +
          'existing intervals with nothing'
      );
    }

    const vehicle = await this.fastify.prisma.vehicle.findUnique({
      where: { id: request.vehicleId },
      select: { id: true, organizationId: true },
    });
    // Each tracker answers for the stretch it was installed, so a swap inside
    // the range replays both.
    const windows = vehicle
      ? await resolveIdentWindows(this.fastify.prisma, vehicle.id, request.from, request.to)
      : [];
    if (!vehicle || windows.length === 0) throw new Error('Vehicle has no device to replay');

    const rows = [];
    for (const window of windows) {
      rows.push(...(await this.fastify.telemetry.getRange(window.ident, window.from, window.to)));
    }
    if (rows.length === 0) {
      return { messagesReplayed: 0, intervalsWritten: 0, intervalsReplaced: 0 };
    }

    // Overlap, not containment: an interval that began before the window is
    // about to be recomputed from inside it, and leaving the old one would
    // double it.
    const { count: intervalsReplaced } = await this.fastify.prisma.activity.deleteMany({
      where: {
        vehicleId: vehicle.id,
        begin: { lte: request.to },
        OR: [{ end: null }, { end: { gte: request.from } }],
        // Only what the engine wrote. An activity derived from an event belongs
        // to that event, and deleting it here would lose the annotation a
        // person put on it.
        eventId: null,
      },
    });

    // The state too, or the replay starts mid-interval and the first thing it
    // does is close one that the range does not contain.
    const profile = await new AnalysisProfileService(
      this.fastify.prisma,
      this.fastify.cache
    ).getProfile('calculators', vehicle.id);
    const slugs = new Set([
      ...CALCULATOR_STATE_KEYS.map((key) => key.slice('interval:'.length)),
      ...Object.keys(profile.config ?? {}),
    ]);
    const stateKeys = [...slugs].map((slug) => `interval:${slug}`);
    await this.fastify.stateManager.setStatesBatch(
      stateKeys.map((key) => ({
        calculatorName: key,
        deviceKey: vehicle.id,
        state: {},
      }))
    );

    const messages = rowsToMessages(rows);

    const result = await new IntervalEngine(this.fastify).process([
      { vehicleId: vehicle.id, organizationId: vehicle.organizationId, messages },
    ]);

    return {
      messagesReplayed: messages.length,
      intervalsWritten: result.intervalsWritten,
      intervalsReplaced,
    };
  }
}

/**
 * Kept for tests and callers that need the key shape without a database.
 *
 * Every built-in slug: a slug removed from the configuration still has state
 * in Redis, and leaving it would let a deleted calculator close one last
 * interval after the replay. Resolved (custom) slugs are added at runtime in
 * `run` — this list alone is not the full clear set.
 */
const CALCULATOR_STATE_KEYS = Object.keys(BUILTIN_CALCULATORS).map((slug) => `interval:${slug}`);
