import { Link } from '@tanstack/react-router';
import { MapPinOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { recordHref } from '@/components/records';
import {
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { useVehicleEvents } from '@/hooks/useEvents';
import type { EventType } from '@/lib/api/types';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatTime } from '@/lib/locale';
import { stateBadgeClass } from '@/lib/stateAppearance';
import { cn } from '@/lib/utils';
import type { CategoryProps } from './types';

const ALL = 'all';

/**
 * What is on now, then the day's events newest first, narrowed by type. An
 * event picked here is marked on the live map where it happened.
 */
export function EventsCategory({
  vehicleId,
  window,
  item,
  onItem,
  eventType,
  onEventType,
  live,
}: CategoryProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  // The filter lives in the URL, so a drill-down link or the browser's back restores it.
  const type = eventType ?? ALL;
  // The types on offer are the day's, from the unfiltered list.
  const day = useVehicleEvents(vehicleId, { ...window, limit: 100 });
  const filtered = useVehicleEvents(vehicleId, {
    ...window,
    limit: 100,
    type: eventType as EventType | undefined,
  });
  // The type from the URL stays on offer before the day loads, or on a day without it.
  const types = [
    ...new Set([
      ...(day.data?.data ?? []).map((event) => event.type),
      ...(eventType ? [eventType] : []),
    ]),
  ];
  const events = filtered.data?.data ?? [];
  const states = live?.activeStates ?? [];

  return (
    <div className="space-y-3 p-3">
      {states.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {states.map((state) => (
            <span
              key={state.slug}
              className={`rounded-md px-1.5 py-0.5 text-2xs font-medium ${stateBadgeClass(state.color)}`}
            >
              {state.name}
            </span>
          ))}
        </div>
      )}
      <Select value={type} onValueChange={(next) => onEventType(next === ALL ? undefined : next)}>
        <SelectTrigger className="h-9 w-56" aria-label={t('common.allTypes')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('common.allTypes')}</SelectItem>
          {types.map((option) => (
            <SelectItem key={option} value={option}>
              {eventLabel(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Card className="gap-0 overflow-hidden py-0">
        {filtered.isLoading ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : events.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">{t('fleet.unitPanel.noEvents')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {events.map((event) => {
              const picked = event.id === item;
              const placed = event.lat != null && event.lon != null;
              return (
                <li key={event.id} className={cn(picked && 'bg-muted')}>
                  <button
                    type="button"
                    onClick={() => onItem(picked ? undefined : event.id)}
                    aria-pressed={picked}
                    className="flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left text-sm transition-colors hover:bg-muted/60"
                  >
                    <span className="w-12 shrink-0 text-muted-foreground tabular-nums">
                      {formatTime(Date.parse(event.timestamp))}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-foreground">
                      {eventLabel(event.type)}
                    </span>
                    {!placed && (
                      <MapPinOff
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-label={t('drilldown.events.noPosition')}
                      />
                    )}
                  </button>
                  {picked && (
                    <div className="px-3 pb-2">
                      <Link
                        to={recordHref('event', event.id) as never}
                        className="text-xs text-accent hover:underline"
                      >
                        {t('drilldown.events.open')}
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
