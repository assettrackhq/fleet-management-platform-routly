import { Card, EmptyState } from '@routly/ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ChartCardProps {
  title: string;
  /** Small controls on the title's line: a toggle, a legend, a count. */
  actions?: ReactNode;
  /** Shown in place of the chart, under the same title, when there is nothing to plot. */
  emptyTitle?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * The card every chart on an analytics screen sits in.
 *
 * The body is a 16rem chart on its own and whatever height the cell gives it
 * on a board, so two charts in one row of a page board line up without either
 * knowing about the other. An empty chart keeps its title: on an arranged
 * screen a bare "no data" says nothing about which block it is.
 */
export function ChartCard({ title, actions, emptyTitle, children, className }: ChartCardProps) {
  return (
    <Card className={cn('gap-0 p-6', className)}>
      <div className="mb-4 flex min-h-8 items-center justify-between gap-2">
        <h3 className="truncate text-lg font-semibold text-foreground">{title}</h3>
        {actions}
      </div>
      {emptyTitle ? (
        <EmptyState title={emptyTitle} className="grow py-8" />
      ) : (
        <div className="min-h-0 grow basis-64">{children}</div>
      )}
    </Card>
  );
}
