export { buildAuditActor } from '../../../lib/logger/audit.js';

export function buildVehicleChanges(
  existing: { [key: string]: unknown },
  incoming: Record<string, unknown>,
  updated: { [key: string]: unknown }
) {
  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};
  for (const key of Object.keys(incoming)) {
    before[key] = existing[key];
    after[key] = updated[key] ?? incoming[key];
  }
  return { before, after };
}
