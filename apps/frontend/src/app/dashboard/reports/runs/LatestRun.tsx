import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useLatestReportRun } from '@/hooks/useReportRuns';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { RunDialog } from './RunDialog';
import { RunStatus } from './RunStatus';

interface LatestRunProps {
  templateId: string;
  timeZone: string;
}
export function LatestRun({ templateId, timeZone }: LatestRunProps) {
  const { t } = useTranslation();
  const query = useLatestReportRun(templateId);
  const [runId, setRunId] = useState<string | null>(null);
  const run = query.data?.data[0];
  return (
    <>
      {run ? (
        <Button
          className="min-h-11 gap-2"
          variant="ghost"
          onClick={(event) => {
            event.stopPropagation();
            setRunId(run.id);
          }}
        >
          <RunStatus status={run.status} />
          {formatDateTime(new Date(run.createdAt), { ...DATETIME_SECONDS, timeZone })}
        </Button>
      ) : query.isLoading ? (
        t('reports.generating')
      ) : query.error ? (
        t('reports.runLoadFailed')
      ) : (
        t('reports.never')
      )}
      {runId && <RunDialog runId={runId} onRun={setRunId} onClose={() => setRunId(null)} />}
    </>
  );
}
