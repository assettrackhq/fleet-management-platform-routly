import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { useDriverAssignments } from '@/hooks';
import { loadFailed } from '@/lib/loadFailed';
import { formatDateTime } from '@/lib/locale';

const RECENT = 5;
/** Day and clock without the year: a stint list is about this month. */
const DATETIME_SHORT: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
};

/**
 * The driver's last few stints, newest first: which unit, from when to when.
 * An open interval ends "now". It reads the same history the reports do, so a
 * key-card swap that never touched the static pairing still shows here.
 */
export function AssignmentHistory({ driverId }: { driverId: string }) {
  const { t } = useTranslation();
  const query = useDriverAssignments({ driverId, limit: RECENT });
  const { data, isLoading, refetch } = query;

  if (isLoading) return <Skeleton className="h-16 w-full" aria-hidden="true" />;
  // One value in a record's field list, so the failure is a line and a retry
  // the size of that line, not the page-sized state a list gets.
  if (loadFailed(query)) {
    return (
      <span role="alert" className="flex flex-wrap items-center gap-x-3 text-muted-foreground">
        {t('common.error')}
        <button type="button" onClick={() => void refetch()} className="min-h-11 text-accent">
          {t('common.retry')}
        </button>
      </span>
    );
  }
  if (!data || data.length === 0) {
    return <span className="text-muted-foreground">{t('drivers.noAssignments')}</span>;
  }

  return (
    <ul className="flex flex-col gap-1.5">
      {data.map((assignment) => (
        <li key={assignment.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Link
            to="/dashboard/vehicles/$id"
            params={{ id: assignment.vehicleId }}
            className="text-accent hover:underline"
          >
            {assignment.Vehicle?.name ?? assignment.vehicleId}
          </Link>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatDateTime(new Date(assignment.startedAt), DATETIME_SHORT)}
            {' – '}
            {assignment.endedAt
              ? formatDateTime(new Date(assignment.endedAt), DATETIME_SHORT)
              : t('drivers.assignmentNow')}
          </span>
        </li>
      ))}
    </ul>
  );
}
