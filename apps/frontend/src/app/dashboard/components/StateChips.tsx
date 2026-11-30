import type { AssetClass } from '@routly/shared';
import { useNow } from '@/hooks/useNow';
import type { LiveVehicle } from '@/lib/api';
import { formatTimeAgo } from '@/lib/formatters';
import { type LiveState, statesFor } from '@/lib/liveStates';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { stateBadgeClass, stateTextClass } from '@/lib/stateAppearance';
import { cn } from '@/lib/utils';
import { StatusBadge, StatusDot } from './StatusBadge';

interface StateChipProps {
  state: LiveState;
  now?: Date;
  className?: string;
}

/** One active state: its configured name and tone, and how long it has held. */
export function StateChip({ state, now, className }: StateChipProps) {
  const since = state.since && now ? formatTimeAgo(state.since, now) : null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-2xs font-medium',
        stateBadgeClass(state.color),
        className
      )}
      title={state.since ? formatDateTime(new Date(state.since), DATETIME_SECONDS) : undefined}
    >
      {state.name}
      {since ? <span className="font-normal opacity-80">{since}</span> : null}
    </span>
  );
}

interface StateChipsProps {
  live: LiveVehicle | undefined;
  /** Drawn while the snapshot has no state for the unit yet. */
  status: string;
  assetClass?: AssetClass;
  /** Secondary chips after the primary; the rest fold into "+N". */
  maxSecondary?: number;
  className?: string;
}

/**
 * A unit's states for the list: the primary chip, then up to `maxSecondary`
 * more ("Parked" + "In geofence" + "Door open"), each with its since. Only the
 * states flagged for the unit list, so turning that flag off hides a state
 * here on the next live update. No live states yet reads as the status chip.
 */
export function StateChips({
  live,
  status,
  assetClass,
  maxSecondary = 2,
  className,
}: StateChipsProps) {
  const now = new Date(useNow(15_000));
  const states = statesFor(live, 'list');
  if (states.length === 0) return <StatusBadge status={status} assetClass={assetClass} />;
  const shown = states.slice(0, 1 + maxSecondary);
  const folded = states.slice(shown.length);
  return (
    <span className={cn('flex flex-wrap items-center gap-1', className)}>
      {shown.map((state) => (
        <StateChip key={state.slug} state={state} now={now} />
      ))}
      {folded.length > 0 && (
        <span
          className="rounded-md bg-secondary px-1.5 py-0.5 text-2xs font-medium text-muted-foreground"
          title={folded.map((state) => state.name).join(', ')}
        >
          +{folded.length}
        </span>
      )}
    </span>
  );
}

interface StateDotProps {
  live: LiveVehicle | undefined;
  status: string;
  assetClass?: AssetClass;
}

/** The primary list state as a bare dot; the status dot until a state arrives. */
export function StateDot({ live, status, assetClass }: StateDotProps) {
  const primary = statesFor(live, 'list')[0];
  if (!primary) return <StatusDot status={status} assetClass={assetClass} />;
  return (
    <span
      title={primary.name}
      className={cn(
        'inline-block size-2.5 shrink-0 rounded-full bg-current',
        stateTextClass(primary.color)
      )}
    />
  );
}
