import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useCreateReportRun, useReportRun } from '@/hooks/useReportRuns';
import type { CreateReportRunRequest } from '@/lib/api/types';
import { ResultTable } from './ResultTable';
import { RunSummary } from './RunSummary';

interface RunViewerProps {
  runId: string;
  onRun: (id: string) => void;
}
export function RunViewer({ runId, onRun }: RunViewerProps) {
  const { t } = useTranslation();
  const query = useReportRun(runId);
  const create = useCreateReportRun();
  const run = query.data;
  if (query.error)
    return (
      <div role="alert">
        <p>
          {t('reports.runLoadFailed')}: {query.error.message}
        </p>
        <Button className="min-h-11" onClick={() => void query.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  if (!run) return <p role="status">{t('reports.generating')}</p>;
  const rerun = () => {
    if (!run.templateId) return;
    const parameters: CreateReportRunRequest = {};
    for (const key of ['from', 'to'] as const)
      if (typeof run.parameters[key] === 'string') parameters[key] = run.parameters[key];
    for (const key of ['vehicleIds', 'groupIds', 'driverIds'] as const) {
      const value = run.parameters[key];
      if (Array.isArray(value))
        parameters[key] = value.filter((id): id is string => typeof id === 'string');
    }
    create.mutate({ id: run.templateId, parameters }, { onSuccess: (next) => onRun(next.id) });
  };
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{run.templateName}</h2>
      <RunSummary run={run} />
      {run.templateId && (
        <Button className="min-h-11" variant="outline" disabled={create.isPending} onClick={rerun}>
          {t('reports.rerun')}
        </Button>
      )}
      {create.error && (
        <p role="alert" className="text-error">
          {t('reports.generateFailed')}: {create.error.message}
        </p>
      )}
      {run.resultRestricted ? (
        <p role="status">{t('reports.resultRestricted')}</p>
      ) : run.resultExpired ? (
        <p role="status">{t('reports.resultExpired')}</p>
      ) : run.status === 'FAILED' ? (
        <p role="alert" className="text-error">
          {t('reports.generateFailed')}: {run.error}
        </p>
      ) : run.result ? (
        <>
          {run.result.filteredCount !== undefined && (
            <p role="status">
              {t(
                run.parameters.geofenceMode === 'outside'
                  ? 'reports.geofenceFilteredOutside'
                  : 'reports.geofenceFiltered',
                {
                  kept: run.result.filteredCount,
                  total: run.result.totalCount ?? run.result.rows.length,
                }
              )}
            </p>
          )}
          {run.result.limited && (
            <p role="status" className="text-warning">
              {t('reports.resultLimited', {
                count: run.result.totalCount ?? run.result.rows.length,
              })}
            </p>
          )}
          <ResultTable runId={run.id} report={run.result} />
        </>
      ) : (
        <p role="status">{t('reports.generating')}</p>
      )}
    </div>
  );
}
