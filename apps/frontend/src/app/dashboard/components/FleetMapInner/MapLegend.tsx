import { useTranslation } from 'react-i18next';
import type { StateCatalogEntry } from '@/lib/liveStates';
import { stateTextClass } from '@/lib/stateAppearance';
import { cn } from '@/lib/utils';
import { statusTextClass } from '@/lib/vehicleStatusColors';

/** The fixed four, for a map whose snapshot has not named its states yet. */
const STATUS_ORDER = ['moving', 'idle', 'stopped', 'offline'] as const;

interface MapLegendProps {
  /** The organization's states; only those flagged for the map are named. */
  states?: StateCatalogEntry[];
}

const ROW =
  'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card/90 px-2 py-1 text-2xs text-muted-foreground shadow-xs backdrop-blur-sm';

/**
 * Names the marker colours. Without it the map asks the reader to guess which
 * shade of grey means "parked" and which means "we have not heard from this
 * vehicle in a while" — a distinction that matters.
 *
 * Built from Event setup: a state flagged for the map is named here with the
 * colour its markers wear, and one turned off the map leaves the legend with
 * it. Until the snapshot lands, the four status colours stand in.
 */
export function MapLegend({ states }: MapLegendProps) {
  const { t } = useTranslation();
  const onMap = (states ?? []).filter((state) => state.showOnMap);
  if (onMap.length === 0) {
    return (
      <div className={ROW}>
        {STATUS_ORDER.map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                'inline-block size-1.5 rounded-full bg-current',
                statusTextClass(status)
              )}
            />
            {t(`status.${status}`)}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className={ROW}>
      {onMap.map((state) => (
        <span key={state.slug} className="inline-flex items-center gap-1.5">
          <span
            className={cn(
              'inline-block size-1.5 rounded-full bg-current',
              stateTextClass(state.color)
            )}
          />
          {state.name}
        </span>
      ))}
    </div>
  );
}
