import { ChevronDown } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { cn } from './cn';

export interface FieldSectionProps {
  title: string;
  /** Open on first paint. The first section is; the rest earn it. */
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * One collapsible group of record fields — General, Statistics, System —
 * so a long record reads as a short list of headings rather than a wall.
 */
export function FieldSection({
  title,
  defaultOpen = false,
  children,
  className,
}: FieldSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <section className={cn('border-b border-border px-5 py-3 last:border-b-0', className)}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
      >
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>
      {isOpen && <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1 pb-2">{children}</dl>}
    </section>
  );
}

export interface FieldRowProps {
  label: string;
  children: ReactNode;
  /** A full-width row for long values like addresses. */
  wide?: boolean;
}

/**
 * One labelled value. A missing value renders as a dash, never as empty.
 * Long values — timestamps, addresses, coordinates — wrap rather than
 * truncate: a half-column on a phone has no hover to read the rest.
 */
export function FieldRow({ label, children, wide }: FieldRowProps) {
  return (
    <div className={wide ? 'col-span-2 min-w-0' : 'min-w-0'}>
      <dt className="text-2xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words text-foreground tabular-nums">{children ?? '—'}</dd>
    </div>
  );
}
