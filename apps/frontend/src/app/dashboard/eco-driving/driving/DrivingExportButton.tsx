import { useTranslation } from 'react-i18next';
import { ExportControl } from '@/components/ExportControl';
import { useExportReport } from '@/hooks';
import type { ExportFormat } from '@/lib/api';
import { endOfLocalDay, startOfLocalDay } from '@/lib/dates';

interface DrivingExportButtonProps {
  reportType: 'DRIVING_SCORE' | 'VIOLATIONS';
  rowGroupBy: 'VEHICLE' | 'DRIVER';
  from: string;
  to: string;
  vehicleIds: string[];
  driverIds: string[];
  /** The criteria on screen (ranking or violations filter); empty means all. */
  criteria: string[];
  /** Violations tab only: the severity filter, as the feed reads it. */
  severity?: string[];
  /** Violations tab only: the minimum scored value. */
  minValue?: number;
}

type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
const SEVERITIES: readonly string[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const FORMATS: ExportFormat[] = ['csv', 'xlsx', 'pdf'];

/**
 * One export control in the driving toolbar: DRIVING_SCORE grouped by
 * the current tab, VIOLATIONS on the violations tab.
 *
 * The file covers what the screen shows: whole local days of the toolbar
 * period, the criteria on screen (`eventTypes`, which the driving reports
 * read as the criterion list) and, for the violations file, the tab's
 * severity and minimum-value filters — normalised the way the feed reads them.
 */
export function DrivingExportButton({
  reportType,
  rowGroupBy,
  from,
  to,
  vehicleIds,
  driverIds,
  criteria,
  severity = [],
  minValue,
}: DrivingExportButtonProps) {
  const { t } = useTranslation();
  const exportReport = useExportReport();

  const severities = severity
    .map((s) => s.toUpperCase())
    .filter((s): s is Severity => SEVERITIES.includes(s));
  const isViolations = reportType === 'VIOLATIONS';

  const run = async (format: ExportFormat) =>
    exportReport.mutateAsync({
      reportType,
      rowGroupBy,
      from: startOfLocalDay(from),
      to: endOfLocalDay(to),
      vehicleIds: vehicleIds.length ? vehicleIds : undefined,
      driverIds: driverIds.length ? driverIds : undefined,
      eventTypes: criteria.length ? criteria : undefined,
      severities: isViolations && severities.length ? severities : undefined,
      minValue: isViolations ? minValue : undefined,
      format,
    });

  return (
    <ExportControl
      formats={FORMATS}
      onExport={run}
      disabled={exportReport.isPending}
      successMessage={t('driving.exported')}
      errorMessage={t('driving.exportFailed')}
    />
  );
}
