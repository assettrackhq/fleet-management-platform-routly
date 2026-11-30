import { Skeleton } from '@routly/ui';
import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface StripFigure {
  key: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: ReactNode;
  /** A qualifier on the value's line: a count beside a distance, a cost beside litres. */
  detail?: ReactNode;
  /** A colour for the glyph only, when the figure carries a judgement. */
  iconClassName?: string;
  /** Makes the figure a way into its detail: the vehicle page opens the matching tab. */
  onSelect?: () => void;
}

/**
 * A screen's headline figures in one hairline-divided strip.
 *
 * The denser sibling of `StatBand`. That one gives each figure a card, a
 * coloured icon tile and a line of its own for the qualifier — right for a
 * vehicle's page, where the figures are the subject, and about 110px of a
 * screen whose subject is the map or the charts under them. Here a figure and
 * its qualifier share a line and the strip comes to about 70px.
 *
 * Its own container query, not the window's: the sidebar takes a share of the
 * window, and on a customisable screen the strip may sit in half a row.
 */
const STRIP = 'grid gap-px overflow-hidden rounded-lg border border-border bg-border shadow-xs';

const COLUMNS = 'grid-cols-2 @2xl:grid-cols-4';

/**
 * The dense strip sits in a board cell two rows tall, beside a column, so every
 * figure has to fit on one line of the grid: as many columns as figures from
 * 36rem up, and three to a row below it, where the board stacks anyway.
 */
const DENSE_COLUMNS: Record<number, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-2 @md:grid-cols-4',
  5: 'grid-cols-3 @xl:grid-cols-5',
  6: 'grid-cols-3 @xl:grid-cols-6',
};

interface CellProps extends Omit<StripFigure, 'key'> {
  dense: boolean;
}

function Cell({ icon: Icon, label, value, detail, iconClassName, onSelect, dense }: CellProps) {
  const Tag = onSelect ? 'button' : 'div';
  return (
    <Tag
      {...(onSelect ? { type: 'button' as const, onClick: onSelect } : {})}
      className={cn(
        // The figure keeps to the cell's foot, so a label on two lines beside
        // one on one line leaves the figures in a row level.
        'flex min-w-0 flex-col justify-between bg-card text-left',
        dense ? 'px-3 py-2' : 'px-4 py-3',
        onSelect && 'cursor-pointer transition-colors hover:bg-muted/60'
      )}
    >
      {/* Wraps to two lines: "Speeding & hars…" said less than the label. */}
      <div className="flex items-start gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn('mt-px size-3.5 shrink-0', iconClassName)} />
        <span className="line-clamp-2 break-words">{label}</span>
      </div>
      {/* Wraps rather than truncates: «31.9 L/100 km» cut to «31.9 L/…» is no figure at all.
          So does the qualifier, except in a dense strip, whose cell height is fixed. */}
      <div className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span
          className={cn(
            'leading-tight font-semibold whitespace-nowrap tabular-nums text-foreground',
            dense ? 'text-base' : 'text-lg'
          )}
        >
          {value}
        </span>
        {detail ? (
          <span
            title={typeof detail === 'string' ? detail : undefined}
            className={cn(
              'min-w-0 text-xs text-muted-foreground tabular-nums',
              dense ? 'truncate' : 'break-words'
            )}
          >
            {detail}
          </span>
        ) : null}
      </div>
    </Tag>
  );
}

interface StatStripProps {
  figures: StripFigure[];
  /** Draws placeholder cells, as many as there will be figures. */
  isLoading?: boolean;
  /** One line of smaller cells, for a strip that shares the width with a side column. */
  dense?: boolean;
  className?: string;
}

export function StatStrip({
  figures,
  isLoading = false,
  dense = false,
  className,
}: StatStripProps) {
  const columns = dense ? (DENSE_COLUMNS[figures.length] ?? DENSE_COLUMNS[6]) : COLUMNS;
  return (
    <div className={cn('@container', className)}>
      <div className={cn(STRIP, columns, dense && 'h-full')}>
        {figures.map(({ key, ...figure }) =>
          isLoading ? (
            <div key={key} className="bg-card px-4 py-3">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="mt-2 h-5 w-28" />
            </div>
          ) : (
            <Cell key={key} {...figure} dense={dense} />
          )
        )}
      </div>
    </div>
  );
}
