import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalShell } from '@/components/ui';
import { RunViewer } from './RunViewer';

interface RunDialogProps {
  runId: string;
  onRun: (id: string) => void;
  onClose: () => void;
}
export function RunDialog({ runId, onRun, onClose }: RunDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <ModalShell labelledBy={titleId} onClose={onClose} className="w-[95vw] max-w-7xl">
      <div className="max-h-[85dvh] space-y-4 overflow-auto p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id={titleId} className="text-lg font-semibold">
            {t('reports.resultTitle')}
          </h1>
          <div className="flex gap-3">
            <a
              className="inline-flex min-h-11 items-center text-primary underline"
              href={`/dashboard/reports/runs/${encodeURIComponent(runId)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('reports.openWindow')}
            </a>
            <Button className="min-h-11" variant="outline" onClick={onClose}>
              {t('reports.close')}
            </Button>
          </div>
        </div>
        <RunViewer key={runId} runId={runId} onRun={onRun} />
      </div>
    </ModalShell>
  );
}
