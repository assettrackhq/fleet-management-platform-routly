import { useTranslation } from 'react-i18next';
import { SnapSheet } from '@/components/sheet';
import { useVehicleEvents } from '@/hooks';
import type { TrackPoint } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatDateTime, TIME_SECONDS } from '@/lib/locale';
import { indexAt } from './replayWindow';

interface ReplayEventsSheetProps {
  vehicleId: string;
  from: string;
  to: string;
  track: TrackPoint[];
  onSeek: (index: number) => void;
  lockScroll?: boolean;
}

export function ReplayEventsSheet({
  vehicleId,
  from,
  to,
  track,
  onSeek,
  lockScroll,
}: ReplayEventsSheetProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  const { data, isLoading, error, refetch } = useVehicleEvents(vehicleId, { from, to, limit: 100 });
  const events = data?.data ?? [];
  return (
    <SnapSheet
      label={t('replay.eventCount', { count: events.length })}
      peekHeight={56}
      topInset={16}
      lockScroll={lockScroll}
    >
      {isLoading && (
        <p className="p-3 text-sm text-muted-foreground">{t('replay.eventsLoading')}</p>
      )}
      {error && (
        <div className="p-3 text-sm text-muted-foreground">
          <p>{t('replay.eventsFailed')}</p>
          <button type="button" onClick={() => void refetch()} className="min-h-11 text-accent">
            {t('common.retry')}
          </button>
        </div>
      )}
      {!isLoading && !error && events.length === 0 && (
        <p className="p-3 text-sm text-muted-foreground">{t('replay.noEvents')}</p>
      )}
      {events.map((event) => (
        <button
          key={event.id}
          type="button"
          onClick={() => onSeek(indexAt(track, event.timestamp))}
          className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-border px-3 py-3 text-left text-sm hover:bg-muted"
        >
          <span>{eventLabel(event.type)}</span>
          <time
            className="shrink-0 text-xs tabular-nums text-muted-foreground"
            dateTime={event.timestamp}
          >
            {formatDateTime(new Date(event.timestamp), TIME_SECONDS)}
          </time>
        </button>
      ))}
    </SnapSheet>
  );
}
