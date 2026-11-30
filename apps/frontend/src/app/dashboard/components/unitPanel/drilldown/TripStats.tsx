import { Link } from '@tanstack/react-router';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import { Button, Card } from '@/components/ui';
import { useTrip } from '@/hooks';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { formatNumber, formatTime } from '@/lib/locale';

interface TripStatsProps {
  tripId: string;
  /** From the day's list, which asked for scores; the trip itself does not carry one. */
  score: number | null;
  towed: boolean;
  onClose: () => void;
}

/**
 * The picked trip's figures, beside its track on the live map. "Open trip"
 * goes to the trip's record, whose first tab is the replay.
 */
export function TripStats({ tripId, score, towed, onClose }: TripStatsProps) {
  const { t } = useTranslation();
  const { data: trip, isLoading } = useTrip(tripId);

  if (!trip) {
    return (
      <Card className="p-3 text-sm text-muted-foreground">
        {isLoading ? t('trips.loadingOne') : t('trips.tripNotFound')}
      </Card>
    );
  }

  const from = trip.startPlace?.label ?? trip.startAddress;
  const to = trip.endPlace?.label ?? trip.endAddress;
  const rows: { key: string; label: string; value: ReactNode }[] = [
    { key: 'from', label: t('trips.fromAddress'), value: from ?? '—' },
    { key: 'to', label: t('trips.toAddress'), value: to ?? '—' },
    { key: 'distance', label: t('common.distance'), value: formatDistance(trip.distance) },
    { key: 'duration', label: t('common.duration'), value: formatDuration(trip.duration) },
    { key: 'avgSpeed', label: t('common.avgSpeed'), value: formatSpeed(trip.avgSpeed) },
    { key: 'maxSpeed', label: t('common.maxSpeed'), value: formatSpeed(trip.maxSpeed) },
  ];
  if (!towed && typeof trip.fuelUsed === 'number') {
    rows.push({
      key: 'fuel',
      label: t('trips.fuelUsed'),
      value: `${formatNumber(trip.fuelUsed, { maximumFractionDigits: 1 })} ${t('format.units.l')}`,
    });
  }
  if (!towed && score !== null) {
    rows.push({ key: 'score', label: t('vehiclePage.driving.score'), value: formatNumber(score) });
  }
  if (trip.driver) {
    rows.push({
      key: 'driver',
      label: t('common.driver'),
      value: <RelatedChip type="driver" id={trip.driver.id} label={trip.driver.name} />,
    });
  }

  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-3">
        <h3 className="text-sm font-semibold text-foreground tabular-nums">
          {formatTime(Date.parse(trip.startTime))} – {formatTime(Date.parse(trip.endTime))}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('drilldown.trips.hide')}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 p-3 text-sm">
        {rows.map((row) => (
          <div key={row.key} className="contents">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="truncate text-right text-foreground tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-border p-3">
        <Button asChild variant="outline" size="sm" className="w-full">
          <Link to="/dashboard/trips/$id" params={{ id: trip.id }}>
            {t('drilldown.trips.open')}
          </Link>
        </Button>
      </div>
    </Card>
  );
}
