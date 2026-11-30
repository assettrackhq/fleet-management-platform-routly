import { Skeleton, TableBody, TableCell, TableRow } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { isModifiedClick as isModified } from './recordHost';
import type { RecordColumn } from './types';

interface RecordRowsProps<T> {
  columns: RecordColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  selectedId?: string | null;
  isLoading?: boolean;
  onSelect?: (row: T) => void;
  /** Ctrl/Cmd-click and middle-click outside the row's link open its page. */
  onOpen: (row: T) => void;
}

/** Whether a click landed on a link inside the row: that link answers it. */
function onLink(event: MouseEvent): boolean {
  return event.target instanceof Element && event.target.closest('a') !== null;
}

/**
 * The body: the rows, or three skeleton lines while the first page is on its
 * way. The first cell is pinned, so a wide table scrolls sideways with the
 * column that says which row this is still on screen.
 *
 * The column with an `href` renders its cell as a real link to the row's
 * page, so hovering shows the URL and right-click offers "Open in new tab"
 * and "Copy link". A plain click on it still selects the row — the panel is
 * the first answer — while a modified click is left to the browser. It sits
 * outside the tab order: the grid is one stop, driven by the arrow keys.
 */
export function RecordRows<T>({
  columns,
  rows,
  rowKey,
  selectedId,
  isLoading,
  onSelect,
  onOpen,
}: RecordRowsProps<T>) {
  const { t } = useTranslation();

  if (isLoading && rows.length === 0) {
    return (
      <TableBody>
        <TableRow>
          <TableCell colSpan={Math.max(columns.length, 1)}>
            <div className="flex flex-col gap-2 py-2" role="status">
              <span className="sr-only">{t('common.loading')}</span>
              <Skeleton className="h-8 w-full" aria-hidden="true" />
              <Skeleton className="h-8 w-full" aria-hidden="true" />
              <Skeleton className="h-8 w-full" aria-hidden="true" />
            </div>
          </TableCell>
        </TableRow>
      </TableBody>
    );
  }

  return (
    <TableBody>
      {rows.map((row) => {
        const id = rowKey(row);
        const selected = selectedId !== undefined && id === selectedId;
        return (
          <TableRow
            key={id}
            onClick={(event) => {
              if (!onSelect) return;
              if (isModified(event)) {
                if (!onLink(event)) onOpen(row);
                return;
              }
              onSelect(row);
            }}
            onAuxClick={(event) => {
              if (event.button === 1 && !onLink(event)) onOpen(row);
            }}
            aria-selected={selected}
            className={cn(
              // The hover tint is TableRow's own --table-row-hover, as on every
              // other table; `group` lets the opaque pinned cell follow it.
              'group',
              onSelect && 'cursor-pointer',
              selected && 'bg-secondary hover:bg-secondary'
            )}
          >
            {columns.map((column, index) => {
              const href = column.href?.(row);
              return (
                <TableCell
                  key={column.key}
                  className={cn(
                    'whitespace-nowrap py-3',
                    column.align === 'right' && 'text-right',
                    index === 0 && 'sticky left-0 z-[5]',
                    index === 0 &&
                      (selected ? 'bg-secondary' : 'bg-card group-hover:bg-table-row-hover')
                  )}
                >
                  {href ? (
                    // The path is caller data, not a route the generic table
                    // can name; the cast is the one place the two meet.
                    <Link
                      to={href as never}
                      tabIndex={-1}
                      onClick={(event) => {
                        if (onSelect && !isModified(event)) event.preventDefault();
                      }}
                      className="inline-flex items-center gap-2 transition-colors hover:text-accent"
                    >
                      {column.render(row)}
                    </Link>
                  ) : (
                    column.render(row)
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        );
      })}
    </TableBody>
  );
}
