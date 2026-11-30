import { formatTimeAgo } from '@/lib/formatters';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';
import type { DriverRow } from './types';

const AT: Intl.DateTimeFormatOptions = { ...DATE_NUMERIC, hour: '2-digit', minute: '2-digit' };

/**
 * When this driver took their current unit: the start of the open assignment
 * interval, the one meaning the column, its sort and the panel share.
 *
 * A static pairing has no start — nobody assigned it at a moment, it is the
 * unit's default driver — so it says so rather than reading as a blank.
 * `withDate` adds the exact moment, for the panel where there is room.
 */
export function DrivingSince({
  row,
  now,
  withDate = false,
}: {
  row: DriverRow;
  now: number;
  withDate?: boolean;
}) {
  if (!row.vehicleId || !row.since) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  const ago = formatTimeAgo(row.since, new Date(now));
  return (
    <span className="whitespace-nowrap text-sm text-muted-foreground">
      {withDate ? `${ago} (${formatDateTime(new Date(row.since), AT)})` : ago}
    </span>
  );
}
