import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RecordTimeline } from '@/components/records/detail';
import type { TimelineItem } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime, formatNumber } from '@/lib/locale';
import { RunDialog } from './RunDialog';
import { RunStatus } from './RunStatus';

interface RunTimelineProps {
  templateId: string;
}
export function RunTimeline({ templateId }: RunTimelineProps) {
  const { t } = useTranslation();
  const [runId, setRunId] = useState<string | null>(null);
  const render = (item: TimelineItem) => (
    <span className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3">
      {(item.status === 'QUEUED' ||
        item.status === 'RUNNING' ||
        item.status === 'SUCCEEDED' ||
        item.status === 'FAILED') && <RunStatus status={item.status} />}
      <span>
        {(item.trigger === 'MANUAL' || item.trigger === 'SCHEDULE' || item.trigger === 'API') &&
          t(`reports.triggers.${item.trigger}`)}
      </span>
      <span>
        {item.requestedBy?.name ??
          item.requestedBy?.email ??
          item.actor?.name ??
          t('reports.system')}
      </span>
      <span>{formatDateTime(new Date(item.at), DATETIME_SECONDS)}</span>
      {item.durationMs != null && (
        <span>
          {t('reports.runDuration', {
            seconds: formatNumber(item.durationMs / 1000, { maximumFractionDigits: 1 }),
          })}
        </span>
      )}
      <span className="text-primary underline">{t('reports.viewResult')}</span>
    </span>
  );
  return (
    <>
      <RecordTimeline
        type="report-template"
        id={templateId}
        extraFilters={[{ kind: 'runs', label: t('reports.runs') }]}
        renderByKind={{ runs: render }}
        onSelectByKind={{
          runs: (item) => {
            if (item.runId) setRunId(item.runId);
          },
        }}
      />
      {runId && <RunDialog runId={runId} onRun={setRunId} onClose={() => setRunId(null)} />}
    </>
  );
}
