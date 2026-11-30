import { AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import { Card, EmptyState, Spinner } from '@/components/ui';
import type { DrivingViolation } from '@/lib/api';
import { formatTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { severityDotClass } from './severityTone';

interface ViolationsSideListProps {
  rows: DrivingViolation[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  isLoading: boolean;
  error: unknown;
  showNoCoordsNote: boolean;
}

interface FlatRow {
  id: string;
  dateTime: string;
  vehicle: { id: string; name: string | null };
  criterion: { name: string };
  severity: string;
  to: unknown;
}

/** The violations beside the map: selection, severity dots, no-coords count. */
export function ViolationsSideList({
  rows,
  selectedId,
  onSelect,
  isLoading,
  error,
  showNoCoordsNote,
}: ViolationsSideListProps) {
  const { t } = useTranslation();
  // Same open feed shape as the table — see `flatten` there.
  const flat = rows as unknown as FlatRow[];
  const withoutCoords = flat.filter((r) => !r.to).length;

  return (
    // Only beside the map: stacked under it, it would be a short scroll box
    // inside the page's scroll, listing the rows the log right below lists.
    // A fixed width beside it, since a third of a laptop's row cuts the names.
    <Card className="hidden min-h-0 gap-0 overflow-auto p-2 @2xl:flex @2xl:w-80 @2xl:flex-none @5xl:w-96">
      {error ? (
        <EmptyState icon={AlertCircle} title={t('driving.loadFailed')} />
      ) : isLoading ? (
        <Spinner label={t('common.loading')} />
      ) : rows.length === 0 ? (
        <EmptyState title={t('driving.noData')} />
      ) : (
        <ul className="space-y-1">
          {withoutCoords > 0 && (
            <li className="px-2 py-1 text-xs text-muted-foreground">
              {`${t('driving.noCoordinates')}: ${withoutCoords}`}
            </li>
          )}
          {flat.map((row) => {
            const picked = row.id === selectedId;
            return (
              // The chip sits beside the select button, not inside it: a link
              // cannot nest in a button. The criterion takes what it needs and
              // the vehicle name gives way, since the chip says it in full on hover.
              <li
                key={row.id}
                className={cn(
                  'flex items-center gap-1 rounded-md pr-2',
                  picked ? 'bg-accent/10' : 'hover:bg-muted/50'
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(picked ? null : row.id)}
                  aria-pressed={picked}
                  className="flex min-h-[44px] min-w-0 max-w-[70%] flex-none items-center gap-2 rounded-md px-2 text-left text-sm"
                >
                  <span
                    className={cn(
                      'inline-block h-2.5 w-2.5 shrink-0 rounded-full',
                      severityDotClass(row.severity)
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">{row.criterion.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatTime(new Date(row.dateTime))}
                  </span>
                </button>
                <span className="ml-auto flex min-w-0">
                  <RelatedChip
                    type="vehicle"
                    id={row.vehicle.id}
                    label={row.vehicle.name ?? row.vehicle.id}
                    className="relative before:absolute before:-inset-y-3 before:inset-x-0 before:content-['']"
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {showNoCoordsNote && (
        <p className="px-2 py-2 text-xs text-muted-foreground">{t('driving.noCoordinatesHint')}</p>
      )}
    </Card>
  );
}
