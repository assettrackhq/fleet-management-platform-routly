import { memo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Crosshair } from 'lucide-react';
import { MapControls } from '@/components/map/MapControls';
import { MapStyleSwitcher } from '@/components/map/MapStyleSwitcher';
import { Button } from '@/components/ui';
import type { StateCatalogEntry } from '@/lib/liveStates';
import { cn } from '@/lib/utils';
import { MapLegend } from './MapLegend';
import { NoPositionNotice } from './NoPositionNotice';
import { useFleetMapController } from './useFleetMapController';
import { type MapOverlay, useMapOverlay } from './useMapOverlay';
import type { MapVehicle } from './vehicleFeatures';

interface FleetMapInnerProps {
  vehicles: MapVehicle[];
  selectedId?: string | null;
  onSelectVehicle?: (id: string) => void;
  /**
   * Off where the surrounding panel already names the colours — the fleet
   * overview counts them in its footer, and two legends stacked in the same
   * corner overlapped each other.
   */
  showLegend?: boolean;
  /** The organization's states, which the legend names. */
  legendStates?: StateCatalogEntry[];
  /** The unit panel's drill-down: a trip's track, or the point of an event. */
  overlay?: MapOverlay | null;
  mobile?: boolean;
  sheetHeight?: number;
  focusRequest?: number;
}

function FleetMapInner({
  vehicles,
  selectedId,
  onSelectVehicle,
  showLegend = true,
  legendStates,
  overlay = null,
  mobile = false,
  sheetHeight = 0,
  focusRequest = 0,
}: FleetMapInnerProps) {
  const { t } = useTranslation();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const {
    mapContainer,
    map,
    isLoaded,
    canFit,
    autoFitEnabled,
    hasUserInteracted,
    handleResumeAutoFit,
    vehiclesWithoutPosition,
  } = useFleetMapController(
    vehicles,
    selectedId,
    onSelectVehicle,
    !mobile && overlay !== null,
    mobile ? sheetHeight : 0,
    focusRequest
  );
  useMapOverlay(map, isLoaded, mobile ? null : overlay);

  return (
    <div ref={wrapperRef} className="relative w-full h-full min-h-[280px] bg-card">
      <div ref={mapContainer} className="absolute inset-0 w-full h-full" />

      <div
        className={cn(
          'absolute right-2 top-2 z-10 flex items-end gap-1.5',
          mobile ? 'flex-row [&_button]:min-h-11 [&_button]:min-w-11' : 'flex-col'
        )}
      >
        <MapStyleSwitcher />
        <MapControls
          map={map}
          isLoaded={isLoaded}
          containerRef={wrapperRef}
          className={mobile ? 'flex-row [&>div]:flex-row' : undefined}
        />
      </div>

      {/* Nothing to draw is a state worth naming: an empty map looks the same
          as a map that failed to load. */}
      {isLoaded && !canFit && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-xs rounded-lg border border-border bg-card/90 p-3 text-center backdrop-blur-sm">
            <p className="text-xs font-medium text-foreground">
              {vehicles.length === 0 ? t('fleet.noVehiclesToShow') : t('fleet.noPositionsYet')}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {vehicles.length === 0
                ? t('fleet.nothingMatchesFilters')
                : t('fleet.noCoordinatesYet')}
            </p>
          </div>
        </div>
      )}

      {/* Bottom-left: what the marker colours mean, which vehicles are missing
          from the map, and the way back to the whole fleet once panning has
          taken you off it. */}
      <div
        className="absolute bottom-2 left-2 z-10 flex flex-col items-start gap-1.5"
        style={mobile ? { bottom: sheetHeight + 8 } : undefined}
      >
        {!autoFitEnabled && hasUserInteracted && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2 bg-background/90 backdrop-blur-sm"
            onClick={handleResumeAutoFit}
            title={t('fleet.recenter')}
            type="button"
            disabled={!canFit}
          >
            <Crosshair className="size-3" />
            {t('fleet.fitToFleet')}
          </Button>
        )}
        <NoPositionNotice vehicles={vehiclesWithoutPosition} />
        {showLegend && <MapLegend states={legendStates} />}
      </div>
    </div>
  );
}

// Memo to prevent re-renders when parent re-renders but vehicles haven't changed
export default memo(FleetMapInner);
