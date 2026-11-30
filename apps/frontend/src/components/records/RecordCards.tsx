import { Skeleton } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { type MouseEvent, type ReactNode, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { type CardRoles, cardRoles } from './cardRoles';
import { isModifiedClick as isModified } from './recordHost';
import type { RecordColumn } from './types';

interface RecordCardsProps<T> {
  columns: RecordColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  selectedId?: string | null;
  isLoading?: boolean;
  onSelect?: (row: T) => void;
  /** Bulk-select mode: the card shows its checkbox and a tap no longer opens it. */
  selecting?: boolean;
}

function Title<T>({
  column,
  row,
  onSelect,
}: {
  column: RecordColumn<T>;
  row: T;
  onSelect?: (row: T) => void;
}) {
  const href = column.href?.(row);
  if (!href) return <>{column.render(row)}</>;
  return (
    // The path is caller data, not a route the generic table can name.
    <Link
      to={href as never}
      onClick={(event: MouseEvent) => {
        if (onSelect && !isModified(event)) event.preventDefault();
      }}
      className="inline-flex min-w-0 items-center gap-2"
    >
      {column.render(row)}
    </Link>
  );
}

/** A meta value that is only a dash says nothing; it hides itself, and its line with it. */
function MetaValue({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.hidden = ['', '—', '-'].includes((el.textContent ?? '').trim());
  });
  return <span ref={ref}>{children}</span>;
}

function Card<T>({
  roles,
  row,
  selected,
  selecting,
  onSelect,
}: {
  roles: CardRoles<T>;
  row: T;
  selected: boolean;
  selecting: boolean;
  onSelect?: (row: T) => void;
}) {
  const open = !selecting && onSelect ? () => onSelect(row) : undefined;
  return (
    <li
      aria-current={selected || undefined}
      onClick={(event) => {
        // A checkbox answers its own tap; a modified click on the title link is the browser's.
        if (isModified(event)) return;
        if (event.target instanceof Element && event.target.closest('button,input,label')) return;
        open?.();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target === event.currentTarget) open?.();
      }}
      tabIndex={open ? 0 : undefined}
      className={cn(
        'flex min-h-14 items-center gap-3 border-b border-border px-4 py-3 outline-none last:border-b-0 focus-visible:bg-secondary',
        open && 'cursor-pointer',
        selected && 'bg-secondary'
      )}
    >
      {selecting && roles.select && <div className="shrink-0">{roles.select.render(row)}</div>}
      <div className="min-w-0 flex-1">
        {/* The name comes first: when it and the chips do not fit one line, the
            chips wrap under it instead of squeezing it to "DAF L…" or nothing. */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="min-w-0 max-w-full truncate font-medium">
            {roles.title && <Title column={roles.title} row={row} onSelect={onSelect} />}
          </div>
          {roles.status && <div className="min-w-0 max-w-full">{roles.status.render(row)}</div>}
        </div>
        {roles.primary.length > 0 && (
          <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {roles.primary.map((column) => (
              <div key={column.key} className="min-w-0">
                <dt className="truncate text-muted-foreground">{column.header}</dt>
                {/* Wraps, chips included: half a phone's card cut "Mercedes-Benz
                    Actros" to "Mercedes-Ben…", and a 44px chip has room for two lines. */}
                <dd className="break-words text-foreground [&_.truncate]:whitespace-normal">
                  {column.render(row)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {roles.meta.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-x-3 text-2xs text-muted-foreground [&:not(:has(>:not([hidden])))]:hidden">
            {roles.meta.map((column) => (
              <MetaValue key={column.key}>{column.render(row)}</MetaValue>
            ))}
          </div>
        )}
      </div>
      {onSelect && !selecting && (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
    </li>
  );
}

/**
 * A phone's list: each row a card with its title, a status chip, a few labelled
 * fields and a chevron, instead of a table scrolling sideways. Tapping it opens
 * the record as a row click does; bulk selection waits for Select mode.
 */
export function RecordCards<T>({
  columns,
  rows,
  rowKey,
  selectedId,
  isLoading,
  onSelect,
  selecting = false,
}: RecordCardsProps<T>) {
  const { t } = useTranslation();
  const roles = cardRoles(columns);

  if (isLoading && rows.length === 0) {
    return (
      <div className="flex flex-col gap-2 p-4" role="status">
        <span className="sr-only">{t('common.loading')}</span>
        {[0, 1, 2].map((n) => (
          <Skeleton key={n} className="h-16 w-full" aria-hidden="true" />
        ))}
      </div>
    );
  }

  return (
    <ul>
      {rows.map((row) => (
        <Card
          key={rowKey(row)}
          roles={roles}
          row={row}
          selected={selectedId !== undefined && rowKey(row) === selectedId}
          selecting={selecting}
          onSelect={onSelect}
        />
      ))}
    </ul>
  );
}
