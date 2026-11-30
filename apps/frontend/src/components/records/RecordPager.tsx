import { Button } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface RecordPagerProps {
  previousHref?: string | null;
  nextHref?: string | null;
  /** `2 of 755`, localised by the caller. Absent without a list to walk. */
  positionText?: string;
  previousLabel: string;
  nextLabel: string;
}

/**
 * Previous/next across the filtered list the reader came from.
 *
 * The list itself lives in `sessionStorage` under the `?list=` key (see
 * `recordList`); without one there is nothing to walk and this renders
 * nothing. Real links, so middle-click opens the sibling in a new tab like
 * every other record link in the shell — but router links, so a plain click
 * steps to the sibling instead of reloading the application.
 */
export function RecordPager({
  previousHref,
  nextHref,
  positionText,
  previousLabel,
  nextLabel,
}: RecordPagerProps) {
  if (!previousHref && !nextHref) return null;
  const button = 'size-11 shrink-0';
  // The sibling's path comes from the list snapshot, not from the route tree
  // the links are typed against; the cast is the one place the two meet.
  return (
    <nav aria-label={positionText ?? previousLabel} className="flex items-center gap-1">
      {previousHref ? (
        <Button variant="ghost" size="icon" className={button} asChild>
          <Link to={previousHref as never} aria-label={previousLabel}>
            <ChevronLeft className="size-4" />
          </Link>
        </Button>
      ) : (
        <span className={button} aria-hidden="true" />
      )}
      {positionText && (
        <span className="min-w-16 text-center text-xs text-muted-foreground tabular-nums">
          {positionText}
        </span>
      )}
      {nextHref ? (
        <Button variant="ghost" size="icon" className={button} asChild>
          <Link to={nextHref as never} aria-label={nextLabel}>
            <ChevronRight className="size-4" />
          </Link>
        </Button>
      ) : (
        <span className={button} aria-hidden="true" />
      )}
    </nav>
  );
}
