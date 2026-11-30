import { badRequest } from '../../../utils/httpErrors.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A `from`/`to` pair checked against a ceiling. Which tracker answers for it is `resolveIdentWindows`. */
export function resolveWindow(from: Date, to: Date, maxDays: number): { from: Date; to: Date } {
  if (from >= to) badRequest('"from" must be before "to"');

  const days = (to.getTime() - from.getTime()) / DAY_MS;
  if (days > maxDays) {
    badRequest(
      `Time range exceeds maximum of ${maxDays} days (requested: ${Math.ceil(days)} days)`
    );
  }
  return { from, to };
}
