import { Link } from '@tanstack/react-router';
import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { BAND, BAND_CELL } from './band';
import { Tile, type TileTone } from './Tile';

export interface StatTileProps {
  icon?: ComponentType<{ className?: string }>;
  label: string;
  value: ReactNode;
  /** A second line under the value — a plate number, a unit, a qualifier. */
  subValue?: ReactNode;
  /** The tile's colour. Neutral unless the figure carries a judgement. */
  tone?: TileTone;
  /** Turns the tile into a link. Both are needed for a parameterised route. */
  to?: string;
  params?: Record<string, string>;
  className?: string;
}

/**
 * One figure with a label. The trip header, the vehicle summary and the fleet
 * KPI strip each had their own version of this tile, differing in padding, in
 * whether the label was uppercase, and in whether a linked tile got a hover
 * state — which is what made the three cards feel like three products.
 *
 * Drawn as FleetSight's metric card: the icon on a coloured tile beside the
 * label, the figure large under it, the qualifier last.
 */
const TILE = cn('flex min-w-0 flex-col', BAND_CELL);

function StatTile({
  icon: Icon,
  label,
  value,
  subValue,
  tone = 'neutral',
  to,
  params,
  className,
}: StatTileProps) {
  const content = (
    <>
      <div className="flex items-center gap-2.5">
        {Icon ? (
          <Tile tone={tone}>
            <Icon />
          </Tile>
        ) : null}
        <span className="truncate text-sm font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="mt-3 text-xl leading-tight font-semibold tabular-nums text-foreground [overflow-wrap:anywhere] sm:truncate sm:text-2xl sm:leading-none">
        {value}
      </div>
      {subValue ? (
        <div className="mt-2 text-xs text-muted-foreground tabular-nums sm:truncate">
          {subValue}
        </div>
      ) : null}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        params={params}
        className={cn(TILE, 'transition-colors hover:bg-muted/60', className)}
      >
        {content}
      </Link>
    );
  }

  return <div className={cn(TILE, className)}>{content}</div>;
}

interface StatBandProps {
  stats: StatTileProps[];
  className?: string;
}

/**
 * The row of tiles under a card's header. The row's own width decides how many
 * fit, not the window's — the sidebar takes its share of that. 11rem is where
 * a label like "Max speed" stops truncating next to its value; a caller with
 * longer labels raises it with `[--band-min:13rem]` in `className`.
 */
export function StatBand({ stats, className }: StatBandProps) {
  if (stats.length === 0) return null;

  return (
    <div className={cn(BAND, className)}>
      {stats.map((stat) => (
        <StatTile key={stat.label} {...stat} />
      ))}
    </div>
  );
}
