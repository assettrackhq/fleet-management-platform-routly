import { useTranslation } from 'react-i18next';
import { formatSpeed, formatTimeAgo } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { FleetRow } from '../fleet-table';
import { StateChips, StateDot } from '../StateChips';

interface FleetMapRowsProps {
  vehicles: FleetRow[];
  selectedId: string | null;
  onSelectVehicle: (id: string) => void;
}

/** The same live rows in the desktop rail and the phone sheet. */
export function FleetMapRows({ vehicles, selectedId, onSelectVehicle }: FleetMapRowsProps) {
  const { t } = useTranslation();
  return (
    <>
      {vehicles.map((v, index) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onSelectVehicle(v.id)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            const next =
              event.key === 'ArrowDown'
                ? (vehicles[index + 1] ?? vehicles[0])
                : (vehicles[index - 1] ?? vehicles[vehicles.length - 1]);
            if (next) {
              event.preventDefault();
              onSelectVehicle(next.id);
            }
          }}
          className={cn(
            'w-full min-h-11 text-left px-3 py-2.5 border-b border-border/40 hover:bg-muted/50 transition-colors flex items-start gap-2.5',
            selectedId === v.id && 'bg-muted'
          )}
        >
          <span className="mt-1">
            <StateDot live={v.live} status={v.status} assetClass={v.assetClass} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-sm text-foreground truncate">{v.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {v.status === 'offline'
                  ? (formatTimeAgo(v.lastSeen ?? '') ?? '—')
                  : formatSpeed(v.speed ?? 0)}
              </span>
            </div>
            <div className="truncate text-xs text-muted-foreground">{v.plateNumber || '—'}</div>
            <StateChips
              live={v.live}
              status={v.status}
              assetClass={v.assetClass}
              className="mt-1"
            />
          </div>
        </button>
      ))}
      {vehicles.length === 0 && (
        <div className="p-6 text-center text-sm text-muted-foreground">{t('fleet.noMatches')}</div>
      )}
    </>
  );
}
