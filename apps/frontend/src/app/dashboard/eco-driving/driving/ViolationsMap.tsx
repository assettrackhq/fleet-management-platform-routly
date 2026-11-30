import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Card } from '@/components/ui';
import type { DrivingPin, DrivingViolation } from '@/lib/api';
import { type SelectedCoords, ViolationMapCanvas } from './ViolationMapCanvas';
import { ViolationsSideList } from './ViolationsSideList';

interface ViolationsMapProps {
  pins: DrivingPin[] | undefined;
  isLoading: boolean;
  error: unknown;
  rows: DrivingViolation[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/**
 * Violation pins, drawn with MapLibre's own clustering.
 *
 * One honest limitation, forced by the feed shape:
 * no supercluster dependency — the map pins carry `{lat, lon, count,
 * severity}` with no id and no criterion, so pie-chart clusters by criterion
 * have nothing to slice by. Native clusters group by proximity (click zooms
 * in) and pins are coloured by severity instead.
 *
 * The canvas lives in its own component under an error boundary: a dead map
 * (no WebGL, blocked tiles) degrades this card alone to a note, never the
 * side list and the table beside it.
 */
export function ViolationsMap({
  pins,
  isLoading,
  error,
  rows,
  selectedId,
  onSelect,
}: ViolationsMapProps) {
  const { t } = useTranslation();
  const selected = (rows.find((r) => r.id === selectedId) ??
    null) as unknown as SelectedCoords | null;

  return (
    // Its own container query: on a board the block may sit in half a row, and
    // the map only takes the side list beside it when there is room for both.
    // A fixed height while the blocks stack, the cell's height on the board.
    <div className="@container h-80 md:h-[32rem] lg:h-full">
      <div className="flex h-full flex-col gap-3 @2xl:flex-row">
        <ErrorBoundary
          fallback={
            <Card className="min-h-0 flex-1 items-center justify-center gap-1 p-6 text-center">
              <p className="text-sm font-medium text-foreground">{t('driving.mapUnavailable')}</p>
              <p className="text-sm text-muted-foreground">{t('driving.mapUnavailableHint')}</p>
            </Card>
          }
        >
          <ViolationMapCanvas pins={pins} selected={selected} />
        </ErrorBoundary>

        <ViolationsSideList
          rows={rows}
          selectedId={selectedId}
          onSelect={onSelect}
          isLoading={isLoading}
          error={error}
          showNoCoordsNote={!!selected && !selected.to && !selected.from}
        />
      </div>
    </div>
  );
}
