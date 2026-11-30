import { SidePanel } from '@routly/ui';
import { useId } from 'react';
import { useVehicleLive } from '@/hooks/useFleetLive';
import { cn } from '@/lib/utils';
import { type DrillState, sectionsFor } from '../../drillSearch';
import type { FleetRow } from '../fleet-table';
import { CategoryPanel } from './drilldown/CategoryPanel';
import { UnitHome } from './UnitHome';

interface UnitPanelProps {
  row: FleetRow;
  onClose: () => void;
  /** The category open in the panel, its picked row and its day, from the URL. */
  drill?: DrillState;
  /** Moves the drill-down; an empty state is the way back to the widgets. */
  onDrill?: (next: DrillState) => void;
}

/**
 * One unit beside the map: live state, sensors, today, events, maintenance,
 * registry and fuel — each a compact card. A card's title widens the panel
 * into that category, with the map still on the right; its back arrow (or
 * Escape) returns to the cards. The map stays visible and keeps the unit
 * centred; the list keeps working under it.
 *
 * Data comes from the hooks the vehicle page reads, so the panel cannot
 * disagree with it: the fifteen-second live poll for now and sensors, today
 * for the figures, the detail endpoint for registry and maintenance. Widgets
 * below the fold mount when scrolled near rather than with the panel. On a
 * phone the panel sheets over the map instead of squeezing beside it.
 */
export function UnitPanel({ row, onClose, drill = {}, onDrill }: UnitPanelProps) {
  const titleId = useId();
  const { live, channels } = useVehicleLive(row.id);
  const towed = (live?.assetClass ?? row.assetClass) === 'UNPOWERED';
  // A link into a category this unit does not have opens on its cards.
  const section =
    drill.section && sectionsFor(towed).includes(drill.section) ? drill.section : undefined;
  const back = () => onDrill?.({});

  return (
    <SidePanel
      labelledBy={titleId}
      // Escape inside a category steps back to the cards, not out of the unit.
      onClose={section ? back : onClose}
      // A bottom sheet on a phone; beside the list at full height on a desktop,
      // docked like the list rather than floating as a card. A category is
      // wider: a timeline and a chart need the room the cards do not.
      className={cn(
        'inset-x-0 top-auto bottom-0 max-h-[75dvh] rounded-t-2xl lg:max-h-none lg:rounded-none lg:border-y-0 lg:border-l-0 lg:shadow-none',
        section ? 'lg:w-[540px]' : 'lg:w-[420px]'
      )}
    >
      {section && onDrill ? (
        <CategoryPanel
          row={row}
          section={section}
          item={drill.item}
          day={drill.day}
          eventType={drill.eventType}
          live={live}
          channels={channels}
          towed={towed}
          titleId={titleId}
          onDrill={(next) => onDrill({ section, ...next })}
          onBack={back}
          onClose={onClose}
        />
      ) : (
        <UnitHome
          row={row}
          live={live}
          channels={channels}
          towed={towed}
          titleId={titleId}
          onClose={onClose}
          onOpen={onDrill ? (next) => onDrill({ section: next }) : undefined}
        />
      )}
    </SidePanel>
  );
}
