import { Link } from '@tanstack/react-router';
import { Activity, Bell, FileText, Route, Truck, UserRound, Wrench, Zap } from 'lucide-react';
import { useContext } from 'react';
import { cn } from '@/lib/utils';
import { isModifiedClick, RecordHostContext } from './recordHost';
import { type RecordType, recordHref } from './recordHref';

const ICONS = {
  vehicle: Truck,
  driver: UserRound,
  trip: Route,
  activity: Activity,
  event: Bell,
  maintenance: Wrench,
  'report-template': FileText,
  'event-type': Zap,
} as const;

interface RelatedChipProps {
  type: RecordType;
  id: string;
  label: string;
  /** Extra classes, e.g. a wider hit area where the chip sits in a dense row. */
  className?: string;
}

/**
 * Another record named inside this one: the trip's vehicle, the unit's
 * driver. A click opens it in the panel host when the screen has a panel for
 * that type, and on its full page when it has none. Underneath it is a link
 * to the full page either way, so a modified click, a middle-click or "Copy
 * link" behave as they do on any link.
 */
export function RelatedChip({ type, id, label, className }: RelatedChipProps) {
  const host = useContext(RecordHostContext);
  const Icon = ICONS[type];
  return (
    // The href is built, not a route the link can be typed against.
    <Link
      to={recordHref(type, id) as never}
      onClick={(event) => {
        // A chip inside a selectable row opens its record, not the row too.
        event.stopPropagation();
        if (isModifiedClick(event)) return;
        if (host?.open(type, id)) event.preventDefault();
      }}
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs max-md:min-h-11 text-foreground transition-colors hover:bg-accent/12 hover:text-accent',
        className
      )}
    >
      <Icon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      {/* Cut in a narrow column; the title reads it out, a tap opens the record. */}
      <span className="truncate" title={label}>
        {label}
      </span>
    </Link>
  );
}
