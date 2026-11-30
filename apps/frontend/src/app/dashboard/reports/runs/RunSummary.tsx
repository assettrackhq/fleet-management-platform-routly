import { useTranslation } from 'react-i18next';
import type { ReportRun } from '@/lib/api/types';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { RunStatus } from './RunStatus';

interface RunSummaryProps {
  run: ReportRun;
}
export function RunSummary({ run }: RunSummaryProps) {
  const { t } = useTranslation();
  const count = (key: string) =>
    Array.isArray(run.parameters[key]) ? run.parameters[key].length : 0;
  const date = (value: unknown) =>
    typeof value === 'string'
      ? formatDateTime(new Date(value), DATETIME_SECONDS)
      : t('reports.none');
  const details = [
    [t('reports.period'), `${date(run.parameters.from)} — ${date(run.parameters.to)}`],
    [
      t('reports.scope'),
      ['vehicleIds', 'groupIds', 'driverIds'].some((key) => count(key))
        ? t('reports.scopeSummary', {
            units: count('vehicleIds'),
            groups: count('groupIds'),
            drivers: count('driverIds'),
          })
        : t('reports.allFleet'),
    ],
    [t('reports.rows'), String(run.rowCount ?? 0)],
    [t('reports.generatedAt'), date(run.result?.generatedAt ?? run.finishedAt)],
    [t('reports.trigger'), t(`reports.triggers.${run.trigger}`)],
    [
      t('reports.requestedBy'),
      run.requestedBy?.name ?? run.requestedBy?.email ?? t('reports.system'),
    ],
  ];
  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <RunStatus status={run.status} />
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
