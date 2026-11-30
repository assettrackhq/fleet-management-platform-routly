import { formatDistanceToNow } from 'date-fns';

/**
 * How long ago something was, in words — "3 hours ago".
 *
 * The console has no i18n, so this is English unconditionally. Surfaces with
 * translations use their own localized formatter instead.
 */
export function ago(timestamp: string | Date): string {
  return formatDistanceToNow(timestamp instanceof Date ? timestamp : new Date(timestamp), {
    addSuffix: true,
  });
}
