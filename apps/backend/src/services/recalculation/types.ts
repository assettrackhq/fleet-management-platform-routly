import type { FastifyInstance } from 'fastify';
import type { TelemetryRow } from 'fleet-telematics-engine';
import type { Event } from '../../types/index.js';

export interface RecalcStatus {
  jobId: string;
  vehicleId: string;
  from: string;
  to: string;
  state: 'running' | 'done' | 'failed';
  chunksDone: number;
  chunksTotal: number;
  eventsAdded: number;
  eventsRemoved: number;
  startedAt: string;
  finishedAt?: string;
  error?: string;
}

export type StartResult =
  | { started: true; status: RecalcStatus }
  | { started: false; reason: 'busy'; status: RecalcStatus | null };

/** A chunk of the period, `[from, to)`. */
export interface ChunkWindow {
  from: Date;
  to: Date;
}

/** One run's detection for one unit, set up once and fed chunk by chunk. */
interface RecalcRun {
  /**
   * Read before the period and not written: detection that needs history to
   * know where it stands — a trip under way at `from`, a fill straddling it —
   * gets it. Rounded up to whole six-hour chunks; it may reach past
   * retention, since a lead-in chunk is only read, never replaced.
   */
  leadInMs: number;
  /** Detection over the next chunk; state carries across chunks. */
  detect(rows: TelemetryRow[]): Event[];
  /**
   * Replaces what the chunk held with what was detected in it. Never called
   * for a chunk that read no telemetry at all: there is nothing to replace
   * its events with.
   */
  replace(from: Date, to: Date, events: Event[]): Promise<{ added: number; removed: number }>;
  /**
   * After the last chunk: for detection that must write the period as one —
   * trips, matched against the stored ones across chunk boundaries. `blind`
   * are the chunks that read no telemetry; nothing stored in them may go.
   */
  finish?(blind: ChunkWindow[]): Promise<{ added: number; removed: number }>;
}

/** Who and what a run is for, beyond the unit and its period. */
interface RecalcContext {
  organizationId: string;
  /** The person who started it, for the history of what it changes. */
  actorId: string | null;
}

export interface RecalcModule {
  /** Keys the lock and the status: `routly:<key>-recalc:*`. */
  key: string;
  prepare(
    fastify: FastifyInstance,
    vehicleId: string,
    period: { from: Date; to: Date },
    context: RecalcContext
  ): Promise<RecalcRun>;
}
