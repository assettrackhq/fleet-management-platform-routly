import { useTranslation } from 'react-i18next';
import { useVehicleEvents } from '@/hooks/useEvents';
import { useNow } from '@/hooks/useNow';
import type { LiveVehicle } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatTimeAgo } from '@/lib/formatters';
import { stateBadgeClass } from '@/lib/stateAppearance';

interface EventsWidgetProps {
  vehicleId: string;
  activeStates?: LiveVehicle['activeStates'];
}

/** What is on plus what just happened: active states, then the last events. */
export function EventsWidget({ vehicleId, activeStates }: EventsWidgetProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  const now = new Date(useNow(15_000));
  const { data } = useVehicleEvents(vehicleId, { limit: 5 });
  const events = data?.data ?? [];

  if ((activeStates ?? []).length === 0 && events.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('fleet.unitPanel.noEvents')}</p>;
  }

  return (
    <div className="space-y-2">
      {(activeStates ?? []).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {(activeStates ?? []).map((state) => (
            <span
              key={state.slug}
              className={`rounded-md px-1.5 py-0.5 text-2xs font-medium ${stateBadgeClass(state.color)}`}
            >
              {state.name}
            </span>
          ))}
        </div>
      )}
      {events.length > 0 && (
        <ul className="divide-y divide-border/60">
          {events.map((event) => (
            <li key={event.id} className="flex items-baseline justify-between gap-2 py-1.5">
              <span className="truncate text-sm text-foreground">{eventLabel(event.type)}</span>
              <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
                {formatTimeAgo(event.timestamp, now) ?? '—'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
