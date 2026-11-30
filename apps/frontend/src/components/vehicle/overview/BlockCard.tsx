import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui';
import { cn } from '@/lib/utils';

interface BlockCardProps {
  title: string;
  /** Beside the title: a link to the tab with the rest, or a picker. */
  aside?: ReactNode;
  /** Above the scrolling body and out of it: the day strip over its list. */
  lead?: ReactNode;
  children: ReactNode;
  /** For a block whose body draws its own edge-to-edge rows. */
  flush?: boolean;
  /** Makes the title a button into the block's own detail, as the unit panel's widgets do. */
  onOpen?: () => void;
}

/**
 * One overview block: a titled card that fills its board cell and scrolls its
 * own body, so a long list never pushes the board's other blocks around.
 */
export function BlockCard({ title, aside, lead, children, flush = false, onOpen }: BlockCardProps) {
  return (
    <Card className="flex min-h-0 flex-col gap-0 overflow-hidden py-0">
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <h3 className="min-w-0 truncate text-sm font-semibold text-foreground">
          {onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className="-mx-1 -my-1.5 inline-flex min-h-11 max-w-full items-center gap-1 rounded-md px-1 transition-colors hover:text-accent"
            >
              <span className="truncate">{title}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ) : (
            title
          )}
        </h3>
        {aside ? <div className="flex shrink-0 items-center gap-1">{aside}</div> : null}
      </div>
      {lead ? <div className="border-b border-border p-3">{lead}</div> : null}
      <div className={cn('scrollbar-thin min-h-0 flex-1 overflow-y-auto', !flush && 'p-3')}>
        {children}
      </div>
    </Card>
  );
}
