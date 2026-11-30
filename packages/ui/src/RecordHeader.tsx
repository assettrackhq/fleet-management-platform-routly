import { Expand, ExternalLink, X } from 'lucide-react';
import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { cn } from './cn';

/** An anchor by another name: the host app's router link. */
export type RecordHeaderLink = ComponentType<ComponentProps<'a'>>;

export interface RecordHeaderProps {
  /** Id for the heading, wired to the panel's `labelledBy`. */
  titleId: string;
  icon: ReactNode;
  title: string;
  subtitle?: string;
  /** A chip after the title: the record's state at a glance. */
  badge?: ReactNode;
  /** Full-page href for the expand control. */
  expandHref: string;
  expandLabel: string;
  /** New-window href. Defaults to the expand href: the full page is a normal
    route, so "open in new window" is a plain link to it. */
  windowHref?: string;
  windowLabel?: string;
  /** What renders the expand link. A plain anchor by default, which reloads
    the document in a single-page app; an app with a router passes its own
    link so expand stays a navigation and still middle-clicks like a link. */
  link?: RecordHeaderLink;
  onClose: () => void;
  closeLabel: string;
}

/**
 * What every record panel opens with: the entity's icon, its name, one line
 * under it, and the three ways out — expand to the full page, open it in a
 * new window, close back to the table.
 *
 * Expand and new window are real links, not buttons that navigate: a reader
 * can middle-click either, and a screen reader hears where they go. New window
 * stays a plain anchor — a new document is the point — while expand goes
 * through `link` so an app with a router does not reload itself to show a page
 * it already has.
 */
export function RecordHeader({
  titleId,
  icon,
  title,
  subtitle,
  badge,
  expandHref,
  expandLabel,
  windowHref,
  windowLabel,
  link,
  onClose,
  closeLabel,
  className,
}: RecordHeaderProps & { className?: string }) {
  const ExpandLink: RecordHeaderLink | 'a' = link ?? 'a';
  return (
    <div className={cn('flex items-start gap-3 border-b border-border px-5 py-4', className)}>
      <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          {/* Wraps: three header buttons leave a 400-px panel little room. */}
          <h2 id={titleId} className="min-w-0 text-base font-semibold break-words text-foreground">
            {title}
          </h2>
          {badge && <span className="shrink-0">{badge}</span>}
        </div>
        {subtitle && <p className="text-sm break-words text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center">
        <ExpandLink
          href={expandHref}
          aria-label={expandLabel}
          title={expandLabel}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <Expand className="size-4" />
        </ExpandLink>
        {windowLabel && (
          <a
            href={windowHref ?? expandHref}
            target="_blank"
            rel="noopener"
            aria-label={windowLabel}
            title={windowLabel}
            className="hidden size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:flex"
          >
            <ExternalLink className="size-4" />
          </a>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}
