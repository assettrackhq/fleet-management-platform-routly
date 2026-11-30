import type { FastifyInstance } from 'fastify';
import { resolveIdentWindows } from '../devices/identWindows.js';
import { readChunk } from './readChunk.js';
import type { ChunkWindow, RecalcModule, RecalcStatus } from './types.js';

export const CHUNK_MS = 6 * 60 * 60 * 1000;

/**
 * The detection itself: lead-in, then each chunk read, detected and written,
 * then the module's `finish`. Throws on failure; the caller records it.
 */
export async function runChunks(
  fastify: FastifyInstance,
  module: RecalcModule,
  rowLimit: number,
  organizationId: string,
  actorId: string | null,
  status: RecalcStatus,
  onChunkDone: () => Promise<void>
): Promise<void> {
  const run = await module.prepare(
    fastify,
    status.vehicleId,
    { from: new Date(status.from), to: new Date(status.to) },
    { organizationId, actorId }
  );
  const from = new Date(status.from).getTime();
  const end = new Date(status.to).getTime();
  const blind: ChunkWindow[] = [];
  // Whole chunks, so no chunk straddles `from`: one that did would be
  // skipped as lead-in, and its part of the period never written.
  const leadIn = Math.ceil(run.leadInMs / CHUNK_MS) * CHUNK_MS;
  // The tracker that was in the unit over each stretch, lead-in included.
  const windows = await resolveIdentWindows(
    fastify.prisma,
    status.vehicleId,
    new Date(from - leadIn),
    new Date(end)
  );
  if (windows.length === 0) throw new Error('The unit has no device to recalculate from');
  for (let at = from - leadIn; at < end; at += CHUNK_MS) {
    const chunkFrom = new Date(at);
    const chunkTo = new Date(Math.min(at + CHUNK_MS, end));
    const rows = await readChunk(fastify.telemetry, windows, chunkFrom, chunkTo, rowLimit);
    const events = run.detect(rows);
    // The lead-in only settles where detection stands; it is not rewritten.
    if (at < from) continue;
    if (rows.length === 0) {
      // Read nothing is not found nothing: a chunk with no telemetry — past
      // retention, a device offline — keeps everything stored in it.
      blind.push({ from: chunkFrom, to: chunkTo });
    } else {
      const written = await run.replace(chunkFrom, chunkTo, events);
      status.eventsAdded += written.added;
      status.eventsRemoved += written.removed;
    }
    status.chunksDone += 1;
    await onChunkDone();
  }
  if (run.finish) {
    const written = await run.finish(blind);
    status.eventsAdded += written.added;
    status.eventsRemoved += written.removed;
  }
}
