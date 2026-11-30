import { useTranslation } from 'react-i18next';
import type { ReportRun } from '@/lib/api/types';

interface RunStatusProps {
  status: ReportRun['status'];
}
export function RunStatus({ status }: RunStatusProps) {
  const { t } = useTranslation();
  const color =
    status === 'SUCCEEDED'
      ? 'bg-success/12 text-success'
      : status === 'FAILED'
        ? 'bg-error/12 text-error'
        : 'bg-info/12 text-info';
  return (
    <span className={`rounded px-2 py-1 text-xs ${color}`}>{t(`reports.runStatus.${status}`)}</span>
  );
}
