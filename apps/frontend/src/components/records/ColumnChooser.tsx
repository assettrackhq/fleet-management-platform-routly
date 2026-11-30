import { Button, Checkbox, Popover, PopoverContent, PopoverTrigger } from '@routly/ui';
import { Columns3, GripVertical } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import type { RecordColumn, RecordGroup } from './types';

interface ColumnChooserProps<T> {
  tableId: string;
  columns: RecordColumn<T>[];
  groups: RecordGroup[];
  visibleKeys: string[];
  onToggle: (key: string) => void;
  onMoveUp: (key: string) => void;
  onReset: () => void;
  showColumnsLabel: string;
  showAllLabel: string;
  moveUpLabel: (column: string) => string;
}

/**
 * Which columns the table shows, and in what order — grouped by what the
 * columns describe, so a table of a dozen sensor channels stays navigable.
 *
 * The available set is whatever the table built, so it cannot be a fixed
 * list. Order is changed by moving a column up, not by dragging: a drag
 * target inside a popover is a lot of machinery for a list of ten. The first
 * column identifies the row and stays locked; hiding it leaves numbers with
 * nothing to attach them to.
 */
export function ColumnChooser<T>({
  tableId,
  columns,
  groups,
  visibleKeys,
  onToggle,
  onMoveUp,
  onReset,
  showColumnsLabel,
  showAllLabel,
  moveUpLabel,
}: ColumnChooserProps<T>) {
  const bands = useMemo(() => {
    const order = groups.map((group) => group.id);
    const byBand = new Map<string, RecordColumn<T>[]>();
    for (const column of columns) {
      const band = column.group ?? '';
      const list = byBand.get(band) ?? [];
      list.push(column);
      byBand.set(band, list);
    }
    const ordered = order.flatMap((id) => {
      const list = byBand.get(id) ?? [];
      byBand.delete(id);
      return list.length > 0 ? [{ id, columns: list }] : [];
    });
    for (const [id, list] of byBand) {
      if (list.length > 0) ordered.push({ id, columns: list });
    }
    return ordered;
  }, [columns, groups]);

  const groupLabel = (id: string) => groups.find((group) => group.id === id)?.label ?? id;

  return (
    <Popover>
      <PopoverTrigger asChild>
        {/* Bordered and full height, like the filters it sits beside. */}
        <Button variant="outline" aria-label={showColumnsLabel}>
          <Columns3 className="mr-1 h-4 w-4" />
          {showColumnsLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="max-h-96 w-64 overflow-y-auto p-2">
        {bands.map(({ id, columns: band }) => (
          <div key={id || 'columns'}>
            {id !== '' && (
              <p className="px-2 pt-2 pb-1 text-2xs font-semibold tracking-wide text-muted-foreground uppercase">
                {groupLabel(id)}
              </p>
            )}
            {band.map((column) => {
              const isVisible = visibleKeys.includes(column.key);
              const isLocked = column.key === columns[0]?.key;
              const label = typeof column.header === 'string' ? column.header : column.key;
              return (
                <div key={column.key} className="flex items-center gap-2 rounded-md px-2 py-1.5">
                  <Checkbox
                    id={`column-${tableId}-${column.key}`}
                    checked={isVisible}
                    disabled={isLocked}
                    onChange={() => onToggle(column.key)}
                  />
                  <label
                    htmlFor={`column-${tableId}-${column.key}`}
                    className={cn('flex-1 truncate text-sm', isLocked && 'text-muted-foreground')}
                  >
                    {column.header}
                  </label>
                  {isVisible && (
                    <button
                      type="button"
                      onClick={() => onMoveUp(column.key)}
                      aria-label={moveUpLabel(label)}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <GripVertical className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={onReset}>
          {showAllLabel}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
