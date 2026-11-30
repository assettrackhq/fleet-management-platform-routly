import { TableHead, TableHeader, TableRow } from '@routly/ui';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RecordColumn, RecordSort } from './types';

interface SortIconProps {
  active: boolean;
  direction: RecordSort['direction'];
}

function SortIcon({ active, direction }: SortIconProps) {
  if (!active) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
  return direction === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
}

interface RecordHeadProps<T> {
  columns: RecordColumn<T>[];
  sort: RecordSort | null;
  onSort: (column: RecordColumn<T>) => void;
}

/** The header row: the ordering a column offers, and which one is in force. */
export function RecordHead<T>({ columns, sort, onSort }: RecordHeadProps<T>) {
  return (
    <TableHeader>
      <TableRow>
        {columns.map((column, index) => {
          const active = column.sortable === true && sort?.field === column.key;
          return (
            <TableHead
              key={column.key}
              onClick={column.sortable ? () => onSort(column) : undefined}
              // A sortable header is a control the keyboard reaches. The key
              // stops here: the grid below reads Enter as "open the row".
              tabIndex={column.sortable ? 0 : undefined}
              onKeyDown={
                column.sortable
                  ? (event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return;
                      event.preventDefault();
                      event.stopPropagation();
                      onSort(column);
                    }
                  : undefined
              }
              aria-sort={
                active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : undefined
              }
              className={cn(
                // Opaque because the header is pinned and rows pass under it:
                // TableHead's own bg-table-header already is.
                'h-11 select-none whitespace-nowrap',
                column.align === 'right' ? 'text-right' : 'text-left',
                column.sortable &&
                  'cursor-pointer transition-colors hover:bg-secondary/80 focus-visible:outline-2 focus-visible:outline-ring',
                // The corner pins both ways, above the cells sliding under it.
                index === 0 && 'left-0 z-20!'
              )}
              style={column.width ? { width: column.width } : undefined}
            >
              <span className="inline-flex items-center gap-1">
                {column.header}
                {column.sortable && (
                  <SortIcon active={active} direction={sort?.direction ?? 'asc'} />
                )}
              </span>
            </TableHead>
          );
        })}
      </TableRow>
    </TableHeader>
  );
}
