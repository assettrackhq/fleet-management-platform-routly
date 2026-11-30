import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type RecordSort, RecordTable, useRecordColumns } from '@/components/records';
import { useRecordTableLabels } from '@/components/records/detail';
import { Button } from '@/components/ui';
import { useExportReportRun } from '@/hooks/useReportRuns';
import type { ReportResponse } from '@/lib/api/types';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { flattenRows, resultColumns } from './columns';

interface ResultTableProps {
  runId: string;
  report: ReportResponse;
}
export function ResultTable({ runId, report }: ResultTableProps) {
  const { t } = useTranslation();
  const labels = useRecordTableLabels();
  const eventLabel = useEventTypeLabel();
  const [sort, setSort] = useState<RecordSort | null>(null);
  const rows = useMemo(() => flattenRows(report), [report]);
  const columns = useMemo(
    () =>
      resultColumns(rows, t, eventLabel).filter(
        (column) => report.reportType !== 'OBJECTS' || column.key !== 'date'
      ),
    [rows, t, eventLabel, report.reportType]
  );
  const tableId = `report-result-${report.reportType}`;
  const { visibleKeys, visibleColumns } = useRecordColumns(tableId, columns);
  const download = useExportReportRun(runId);
  const sorted = useMemo(
    () =>
      !sort
        ? rows
        : [...rows].sort((a, b) => {
            const left = a[sort.field];
            const right = b[sort.field];
            const result =
              typeof left === 'number' && typeof right === 'number'
                ? left - right
                : String(left ?? '').localeCompare(String(right ?? ''), undefined, {
                    numeric: true,
                  });
            return sort.direction === 'asc' ? result : -result;
          }),
    [rows, sort]
  );
  return (
    <div className="space-y-3 [&_button]:min-h-11 [&_button]:min-w-11">
      <div className="flex flex-wrap gap-2">
        {(['pdf', 'xlsx', 'csv'] as const).map((format) => (
          <Button
            key={format}
            variant="outline"
            className="min-h-11"
            disabled={download.isPending || visibleKeys.length === 0}
            onClick={() => download.mutate({ format, columns: visibleKeys.join(',') })}
          >
            {t(`common.exportFormats.${format}`)}
          </Button>
        ))}
      </div>
      {download.error && (
        <p role="alert" className="text-error">
          {t('reports.exportError', { format: '' })}: {download.error.message}
        </p>
      )}
      <RecordTable
        tableId={tableId}
        columns={columns}
        rows={sorted}
        rowKey={(row) => `${row.id}:${row.currency ?? ''}`}
        sort={sort}
        onSortChange={setSort}
        emptyTitle={t('reports.noRows')}
        errorTitle={t('reports.runLoadFailed')}
        countText={t('reports.rowCount', {
          count: rows.filter((row) => !row.id.startsWith('TOTAL:')).length,
        })}
        footerExtra={
          report.totals && (
            <div className="flex flex-wrap gap-3">
              <strong>{t('reports.total')}</strong>
              {visibleColumns
                .filter((column) => report.totals?.[column.key] !== undefined)
                .map((column) => (
                  <span key={column.key}>
                    {column.header}: {column.render({ id: 'totals', name: '', ...report.totals })}
                  </span>
                ))}
            </div>
          )
        }
        paging={{ mode: 'pages', page: 1, totalPages: 1, onPageChange: () => undefined }}
        {...labels}
      />
    </div>
  );
}
