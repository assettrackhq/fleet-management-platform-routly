import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Skeleton } from '@/components/ui';

interface TableTitleProps {
  title: string;
  /** Rows in the table, said beside the title. */
  count?: number;
  /** Controls on the title's line: the record table's column chooser. */
  actions?: ReactNode;
}

/** The line above each record table on this page: its name, its size, its chooser. */
export function TableTitle({ title, count, actions }: TableTitleProps) {
  const { t } = useTranslation();
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-baseline gap-2">
        <h3 className="truncate text-lg font-semibold text-foreground">{title}</h3>
        {count !== undefined ? (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {t('common.totalCount', { count })}
          </span>
        ) : null}
      </div>
      {actions}
    </div>
  );
}

/** A table block before its rows land: the card's shape, with placeholder rows. */
export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <Card className="gap-2 overflow-hidden p-4" aria-label={t('common.loading')}>
      {Array.from({ length: rows }).map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows never reorder
        <Skeleton key={i} className="h-11 w-full shrink-0" />
      ))}
    </Card>
  );
}
