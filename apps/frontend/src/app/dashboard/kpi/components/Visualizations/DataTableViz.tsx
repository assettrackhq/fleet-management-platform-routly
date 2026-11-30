import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import type { ReportResponse } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { getMetricDef } from '../../constants';
import type { MetricKey } from '../../types';
import { formatMetricValue } from '../../utils';

interface DataTableVizProps {
  data: ReportResponse;
  metric: MetricKey;
  secondaryMetric?: MetricKey;
}

// A ranking table is inherently "top N", so cap the rendered rows after sorting.
const RANKING_ROW_LIMIT = 100;

export function DataTableViz({ data, metric, secondaryMetric }: DataTableVizProps) {
  const { t } = useTranslation();
  const [sortAsc, setSortAsc] = useState(false);
  const primaryDef = getMetricDef(metric);
  const secondaryDef = secondaryMetric ? getMetricDef(secondaryMetric) : null;

  const sorted = useMemo(() => {
    const copy = [...data.rows];
    copy.sort((a, b) => {
      const aVal = (a[metric] as number) ?? 0;
      const bVal = (b[metric] as number) ?? 0;
      return sortAsc ? aVal - bVal : bVal - aVal;
    });
    return copy;
  }, [data.rows, metric, sortAsc]);

  if (!data.rows.length) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        {t('common.noData')}
      </div>
    );
  }

  return (
    <div className="overflow-auto h-full">
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border">
            <TableHead className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">
              #
            </TableHead>
            <TableHead className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">
              {t('common.name')}
            </TableHead>
            <TableHead
              className="px-3 py-2 text-right text-xs font-medium text-muted-foreground cursor-pointer
                hover:text-foreground select-none"
              onClick={() => setSortAsc((p) => !p)}
            >
              {t(primaryDef.labelKey)} {sortAsc ? '\u2191' : '\u2193'}
            </TableHead>
            {secondaryDef && (
              <TableHead className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
                {t(secondaryDef.labelKey)}
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, RANKING_ROW_LIMIT).map((row, i) => (
            <TableRow
              key={row.id}
              className={cn('border-b border-border last:border-b-0', 'hover:bg-muted/30')}
            >
              <TableCell className="px-3 py-2 text-muted-foreground">{i + 1}</TableCell>
              <TableCell className="px-3 py-2 font-medium text-foreground">{row.name}</TableCell>
              <TableCell className="px-3 py-2 text-right tabular-nums">
                {formatMetricValue((row[metric] as number) ?? 0, metric)}
              </TableCell>
              {secondaryMetric && (
                <TableCell className="px-3 py-2 text-right tabular-nums">
                  {formatMetricValue((row[secondaryMetric] as number) ?? 0, secondaryMetric)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {data.rows.length > RANKING_ROW_LIMIT && (
        <div className="px-3 py-2 text-center text-xs text-muted-foreground">
          {t('common.showingTopOf', { limit: RANKING_ROW_LIMIT, total: data.rows.length })}
        </div>
      )}
    </div>
  );
}
