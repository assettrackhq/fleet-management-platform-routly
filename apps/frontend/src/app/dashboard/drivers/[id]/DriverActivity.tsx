import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/app/dashboard/components/DashboardStates';
import { Card, EmptyState, Skeleton } from '@/components/ui';
import { useDrivingViolations, useTrips } from '@/hooks';
import { formatDateTime } from '@/lib/locale';
import { formatMagnitude } from '@/lib/violationFormat';

interface DriverActivityProps {
  driverId: string;
  from: string;
  to: string;
}

function CardSkeleton() {
  const { t } = useTranslation();
  return <Skeleton className="h-11 w-full" aria-label={t('common.loading')} />;
}

/**
 * The driver's last violations and trips. Each list keeps its three states
 * apart — a failed request shows an error with a retry, never "no data".
 */
export function DriverActivity({ driverId, from, to }: DriverActivityProps) {
  const { t } = useTranslation();
  const violations = useDrivingViolations({ from, to, driverIds: [driverId], limit: 5 });
  const trips = useTrips({ driverId, limit: 10 });
  const recent = violations.data?.pages.flatMap((p) => p.rows) ?? [];
  const tripRows = trips.data?.data ?? [];

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Card className="gap-0 p-4">
        <h3 className="mb-2 text-sm font-medium text-muted-foreground">
          {t('driving.recentViolations')}
        </h3>
        {violations.isError ? (
          <ErrorState message={t('driving.loadFailed')} onRetry={() => violations.refetch()} />
        ) : !violations.data ? (
          <CardSkeleton />
        ) : recent.length === 0 ? (
          <EmptyState title={t('driving.noData')} />
        ) : (
          <ul className="space-y-1">
            {recent.map((v) => (
              <li key={v.id} className="flex min-h-[44px] items-center gap-2 text-sm">
                <span className="flex-1 truncate">
                  {v.criterion.name} · {formatMagnitude(v)}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDateTime(new Date(v.dateTime))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="gap-0 p-4">
        <h3 className="mb-2 text-sm font-medium text-muted-foreground">
          {t('driving.driverTrips')}
        </h3>
        {trips.isError ? (
          <ErrorState message={t('driving.loadFailed')} onRetry={() => trips.refetch()} />
        ) : !trips.data ? (
          <CardSkeleton />
        ) : tripRows.length === 0 ? (
          <EmptyState title={t('driving.noData')} />
        ) : (
          <ul className="space-y-1">
            {tripRows.map((trip) => (
              <li key={trip.id}>
                <Link
                  to="/dashboard/trips/$id"
                  params={{ id: trip.id }}
                  className="flex min-h-[44px] items-center gap-2 rounded-md text-sm hover:underline"
                >
                  <span className="flex-1 truncate">{trip.vehicle.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatDateTime(new Date(trip.startTime))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
