import type { Prisma, PrismaClient } from '@prisma/client';
import { upsertReplayedEvents } from '../../repositories/replayedEvents.js';
import type { Event, NormalizedMessage } from '../../types/index.js';
import type { FuelProfile } from '../analysis-config/fuelProfile.js';
import { FUEL_CONFIG_KEY, FuelCalculator } from '../calculators/FuelCalculator.js';
import { deviceIdsAt } from '../devices/identWindows.js';
import { eventColumns } from '../ingest/eventColumns.js';
import { eventNaturalKey } from '../ingest/eventId.js';

const FUEL_TYPES = ['FUEL_FILL', 'FUEL_DRAIN'] as const;

/**
 * One unit's fuel detection run again over a stretch of its stored telemetry,
 * on the fuel module it has now (#114). The calculator state carries from one
 * chunk to the next, so a fill that straddles a chunk boundary is one fill.
 */
export class FuelReplay {
  private readonly calculator = new FuelCalculator();
  private state: Record<string, unknown> = this.calculator.getInitialState();

  constructor(
    private readonly vehicleId: string,
    private readonly profile: FuelProfile
  ) {}

  detect(messages: NormalizedMessage[]): Event[] {
    const events: Event[] = [];
    for (const message of messages) {
      const input = { ...this.state, [FUEL_CONFIG_KEY]: this.profile };
      const result = this.calculator.process(message, this.vehicleId, input);
      this.state = result.newState;
      events.push(...result.events);
    }
    return events;
  }
}

/**
 * Replace a chunk's fill and drain events with the recalculated ones, in one
 * transaction. An event with the same natural key keeps its generated id,
 * so a notification or alert that points at it still does;
 * only what changed is removed or added. Nothing is notified: these are
 * history, not news.
 */
export async function replaceFuelEvents(
  prisma: PrismaClient,
  vehicleId: string,
  from: Date,
  to: Date,
  events: Event[]
): Promise<{ removed: number; added: number }> {
  const { organizationId } = await prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: { organizationId: true },
  });
  const deviceIds = await deviceIdsAt(
    prisma,
    events.map((e) => ({ vehicleId: e.vehicleId, at: e.timestamp }))
  );
  const rows = events.map((e, index) => ({
    ...eventNaturalKey(e),
    ...eventColumns(e),
    deviceId: deviceIds[index],
    organizationId,
    vehicleId: e.vehicleId,
    type: e.type,
    timestamp: e.timestamp,
    endTimestamp: e.endTimestamp ?? null,
    lat: e.lat ?? null,
    lon: e.lon ?? null,
    data: (e.data ?? {}) as Prisma.InputJsonValue,
  }));

  return prisma.$transaction(async (tx) => {
    const { count: removed } = await tx.event.deleteMany({
      where: {
        vehicleId,
        type: { in: [...FUEL_TYPES] },
        timestamp: { gte: from, lt: to },
        NOT: rows.map(({ vehicleId, type, timestamp, dedupeKey }) => ({
          vehicleId,
          type,
          timestamp,
          dedupeKey,
        })),
      },
    });
    const added = await upsertReplayedEvents(tx, rows);
    return { removed, added };
  });
}
