import type { NormalizedMessage } from '../../types/index.js';
import { OFFLINE_SLUG } from '../offline/plan.js';
import { type ActivityTransition, applyStatefulTransition } from './dynamicEvents.activities.js';

/**
 * Close an open `offline` row on the vehicle's next message.
 *
 * The row is opened by the offline monitor (`services/offline`); here it only
 * ends, at the first message of the batch newer than its begin. Newer, because
 * a provider redelivering a batch already stored would otherwise close the
 * interval at or before the moment it began — and the monitor could never
 * reopen it, the unique key already holding that begin. The open row comes
 * from the batch's one open-Activity lookup; nothing is read per message.
 */
export function closeOfflineOnMessages(args: {
  vehicleIds: string[];
  messagesByVehicle: Map<string, NormalizedMessage[]>;
  openActivities: Map<string, string>;
  begins: Map<string, Date>;
  transitions: ActivityTransition;
}): void {
  for (const vehicleId of args.vehicleIds) {
    const begin = args.begins.get(`${vehicleId}|${OFFLINE_SLUG}`);
    if (!begin) continue;

    let first: Date | null = null;
    for (const message of args.messagesByVehicle.get(vehicleId) ?? []) {
      if (message.timestamp > begin && (!first || message.timestamp < first)) {
        first = message.timestamp;
      }
    }
    if (!first) continue;

    applyStatefulTransition({
      openActivities: args.openActivities,
      transitions: args.transitions,
      vehicleId,
      slug: OFFLINE_SLUG,
      conditionTrue: false,
      fired: false,
      level: true,
      at: first,
    });
  }
}
