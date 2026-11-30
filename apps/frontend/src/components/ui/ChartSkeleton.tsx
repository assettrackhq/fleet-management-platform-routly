import { Card, Skeleton } from '@routly/ui';
import { cn } from '@/lib/utils';

/**
 * What a chart looks like before its data lands.
 *
 * The placeholder it replaces was the word "Loading chart…" centred in an empty
 * card — grey text where a chart is about to be, which reads as a chart that
 * has nothing to show rather than one that is still arriving, and which jumps
 * the page by however much the real chart is taller than one line of text. Two
 * of them sit side by side on Eco-driving, so the whole page moved when they
 * resolved.
 *
 * Bars of uneven height rather than one grey block: the shape is the message.
 * The heights are fixed rather than random so the skeleton does not redraw
 * differently on every render, which is its own kind of flicker.
 */

const BARS = [45, 72, 38, 61, 88, 54, 70, 42, 66, 80, 50, 63];

interface ChartSkeletonProps {
  /** Announced while the region is empty. Pass the app's own wording. */
  label: string;
  className?: string;
}

export function ChartSkeleton({ label, className }: ChartSkeletonProps) {
  return (
    <Card
      className={cn('gap-3', className)}
      // `busy` rather than a live region: the chart replaces this rather than
      // adding to it, and a screen reader should hear the result, not the wait.
      aria-busy="true"
      aria-label={label}
    >
      <div className="px-3">
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="flex h-40 items-end gap-1.5 px-3" aria-hidden="true">
        {BARS.map((height, index) => (
          <Skeleton
            // The bars are a fixed decorative sequence, not data; the index is
            // the only identity they have.
            // biome-ignore lint/suspicious/noArrayIndexKey: positional placeholder
            key={index}
            className="flex-1 rounded-sm"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
    </Card>
  );
}
