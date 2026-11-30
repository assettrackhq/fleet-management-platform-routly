import type { PrismaClient } from '@prisma/client';
import type { NormalizedMessage } from '../../types/index.js';
import { tripRows } from '../tripRows.js';

/**
 * A morning from `start`: 20 min driving, 8 min stopped, 22 min driving,
 * then parked for 70 min — one message every ten seconds at 50 km/h.
 */
export function morning(ident: string, start: Date): NormalizedMessage[] {
  const messages: NormalizedMessage[] = [];
  let lat = 59;
  for (let s = 0; s <= 120 * 60; s += 10) {
    const minute = s / 60;
    const moving = (minute > 0 && minute <= 20) || (minute > 28 && minute <= 50);
    if (moving) lat += 0.00125;
    messages.push({
      ident,
      timestamp: new Date(start.getTime() + s * 1000),
      lat,
      lon: 18,
      speed: moving ? 50 : 0,
      course: 0,
      satellites: 9,
      ignition: false,
      positionValid: true,
      rawData: {},
    } as unknown as NormalizedMessage);
  }
  return messages;
}

/** What a person enters on a trip: a manual type, a rate, a record note, an expense. */
export async function annotate(
  prisma: PrismaClient,
  who: { orgId: string; userId: string },
  tripId: string,
  body: string
) {
  await tripRows(prisma).update({
    where: { id: tripId },
    data: {
      organizationId: who.orgId,
      tripType: 'BUSINESS',
      autoClassified: false,
      mileageRate: 0.5,
    },
  });
  await prisma.recordNote.create({
    data: {
      organizationId: who.orgId,
      targetType: 'TRIP',
      targetId: tripId,
      authorId: who.userId,
      authorName: 'Ann',
      body,
    },
  });
  await prisma.tripExpense.create({
    data: { organizationId: who.orgId, activityId: tripId, type: 'TOLL', amount: 12 },
  });
}

/** A job's status as `start` would have written it, for running the job directly. */
export const running = (vehicleId: string, from: Date, to: Date) => ({
  jobId: `itest-${Date.now()}`,
  vehicleId,
  from: from.toISOString(),
  to: to.toISOString(),
  state: 'running' as const,
  chunksDone: 0,
  chunksTotal: 1,
  eventsAdded: 0,
  eventsRemoved: 0,
  startedAt: new Date().toISOString(),
});
