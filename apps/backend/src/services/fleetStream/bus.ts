import { closeHub } from './hub.js';
import { resetPublisher } from './publish.js';

/**
 * The live fleet's fan-out: ingest publishes per organisation (`publish.ts`),
 * each process holds one subscriber and hands what it hears to its sockets
 * (`hub.ts`), and every delivery is gated on the socket's audience
 * (`channel.ts`).
 */
export { canDeliver, type FleetUpdate } from './channel.js';
export { subscribeFleetUpdates } from './hub.js';
export { COALESCE_MS, publishFleetUpdates } from './publish.js';

/**
 * Close the subscriber and drop pending trailing sends. The stream route runs
 * it when the app closes; tests run it between cases.
 */
export async function closeFleetStreamBus(): Promise<void> {
  resetPublisher();
  await closeHub();
}
