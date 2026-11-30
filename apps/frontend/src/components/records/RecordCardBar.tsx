import { Button } from '@routly/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordColumn, RecordSort } from './types';

interface RecordCardBarProps<T> {
  columns: RecordColumn<T>[];
  sort: RecordSort | null;
  onSort: (sort: RecordSort) => void;
  /** Offered when the table has a bulk action to select for. */
  canSelect: boolean;
  selecting: boolean;
  onSelecting: (selecting: boolean) => void;
  /** Controls at the bar's end, such as the column chooser. */
  actions?: ReactNode;
}

/** What the column headers do on a desktop: ordering, and bulk Select mode. */
export function RecordCardBar<T>({
  columns,
  sort,
  onSort,
  canSelect,
  selecting,
  onSelecting,
  actions,
}: RecordCardBarProps<T>) {
  const { t } = useTranslation();
  const sortable = columns.filter((column) => column.sortable && typeof column.header === 'string');
  if (sortable.length === 0 && !canSelect && !actions) return null;
  const field = sort?.field ?? sortable[0]?.key ?? '';
  const direction = sort?.direction ?? 'asc';
  return (
    <div className="flex items-center gap-2 border-b border-border p-2">
      {sortable.length > 0 && (
        <>
          <select
            aria-label={t('common.records.sort')}
            value={field}
            onChange={(event) => onSort({ field: event.target.value, direction })}
            className="min-h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
          >
            {sortable.map((column) => (
              <option key={column.key} value={column.key}>
                {t('common.records.sort')}: {column.header}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="icon"
            className="min-h-11 min-w-11"
            aria-label={t(
              direction === 'asc' ? 'common.records.ascending' : 'common.records.descending'
            )}
            onClick={() => onSort({ field, direction: direction === 'asc' ? 'desc' : 'asc' })}
          >
            {direction === 'asc' ? (
              <ArrowUp className="size-4" />
            ) : (
              <ArrowDown className="size-4" />
            )}
          </Button>
        </>
      )}
      {canSelect && (
        <Button
          variant={selecting ? 'default' : 'outline'}
          className="min-h-11"
          onClick={() => onSelecting(!selecting)}
        >
          {t(selecting ? 'common.records.selectDone' : 'common.records.select')}
        </Button>
      )}
      {actions}
    </div>
  );
}
