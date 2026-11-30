import { toDateInputValue } from '@/lib/dates';

/**
 * Where the period sits against `drivingScore.since`.
 *
 * The API trims the period to `since` itself, so only a period that ends
 * before it has nothing to show (`all`). One that merely starts before it
 * still has data from `since` on (`partial`): the screen shows it, with a
 * note that the earlier days do not count. Dates are the toolbar's local
 * `YYYY-MM-DD`, compared with the local day `since` falls on.
 */
export type SinceStatus = 'none' | 'partial' | 'all';

export function sinceStatus(
  from: string,
  to: string,
  since: string | null | undefined
): SinceStatus {
  if (!since) return 'none';
  const at = new Date(since);
  if (Number.isNaN(at.getTime())) return 'none';
  const day = toDateInputValue(at);
  if (to < day) return 'all';
  return from < day ? 'partial' : 'none';
}
