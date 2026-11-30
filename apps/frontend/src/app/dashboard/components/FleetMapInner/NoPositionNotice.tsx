import { MapPinOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui';
import type { VehicleRow } from '@/lib/transformers';

/**
 * The vehicles the map cannot draw.
 *
 * A tracker that has never sent a fix, or whose last one was (0, 0), is
 * filtered out before the map sees it — so the panel counted 55 vehicles while
 * the map showed 41 and said nothing about the other fourteen. Silence there
 * reads as "everything is on the map", which is the one thing it is not.
 */

interface NoPositionNoticeProps {
  vehicles: VehicleRow[];
}

export function NoPositionNotice({ vehicles }: NoPositionNoticeProps) {
  const { t } = useTranslation();
  if (vehicles.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg border border-border bg-card/90 px-2 py-1 text-xs text-muted-foreground shadow-xs backdrop-blur-sm transition-colors hover:bg-secondary hover:text-foreground"
        >
          <MapPinOff className="size-3" />
          {t('fleet.withoutPosition', { count: vehicles.length })}
        </button>
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="start"
        sideOffset={6}
        className="max-h-64 w-56 overflow-y-auto p-1.5 scrollbar-thin"
      >
        <p className="px-1 pb-2 text-xs text-muted-foreground">{t('fleet.noPositions')}</p>
        <ul className="space-y-0.5">
          {vehicles.map((vehicle) => (
            <li
              key={vehicle.id}
              className="flex items-baseline justify-between gap-2 rounded-md px-1 py-0.5 text-xs"
            >
              <span className="truncate text-foreground">{vehicle.name}</span>
              <span className="shrink-0 text-xs capitalize text-muted-foreground">
                {vehicle.status}
              </span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
