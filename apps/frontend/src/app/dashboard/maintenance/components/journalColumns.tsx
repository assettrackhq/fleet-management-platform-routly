import type { TFunction } from 'i18next';
import { Paperclip } from 'lucide-react';
import { recordCost, recordVehicleName } from '@/components/maintenance/describeMaintenanceRecord';
import { type RecordColumn, recordHref } from '@/components/records';
import { Checkbox } from '@/components/ui';
import type { MaintenanceRecordView } from '@/lib/api';
import { DATE_NUMERIC, formatDateTime, formatNumber } from '@/lib/locale';

/** The journal's id in the column preferences. */
export const JOURNAL_TABLE_ID = 'maintenance-journal';

const dash = <span className="text-muted-foreground">—</span>;

interface JournalSelection {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  allSelected: boolean;
}

/**
 * The journal rows: date, machine, service, counters, performer, cost and an
 * attachment mark. With edit rights a checkbox column leads, for bulk delete;
 * the checkbox is its own gesture, not a row click.
 */
export function buildJournalColumns(
  t: TFunction,
  selection: JournalSelection | null
): RecordColumn<MaintenanceRecordView>[] {
  const columns: RecordColumn<MaintenanceRecordView>[] = [
    {
      key: 'performedAt',
      mobile: 'primary',
      header: t('maintenance.performedAt'),
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatDateTime(new Date(row.performedAt), DATE_NUMERIC)}
        </span>
      ),
      href: (row) => recordHref('maintenance', row.id),
    },
    {
      key: 'vehicle',
      mobile: 'title',
      header: t('common.vehicle'),
      render: (row) => recordVehicleName(row) ?? dash,
    },
    {
      key: 'service',
      mobile: 'primary',
      header: t('maintenance.service'),
      sortable: true,
      render: (row) => (
        // A flex row, so the chip wraps under the name whole rather than
        // breaking its own background across two lines of a phone's card.
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {row.name}
          {row.status === 'DETECTED' && (
            <span className="rounded-md bg-warning/12 px-2 py-0.5 text-xs font-medium text-warning">
              {t('maintenance.statusDetected')}
            </span>
          )}
          {row.attachments.length > 0 && (
            <Paperclip
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-label={t('maintenance.attachment')}
            />
          )}
        </span>
      ),
    },
    {
      key: 'odometer',
      mobile: 'hidden',
      header: t('maintenance.mileageShort'),
      align: 'right',
      sortable: true,
      render: (row) =>
        row.odometerKm === null ? (
          dash
        ) : (
          <span className="tabular-nums">{formatNumber(Math.round(row.odometerKm))}</span>
        ),
    },
    {
      key: 'engineHours',
      mobile: 'hidden',
      header: t('maintenance.engineHoursShort'),
      align: 'right',
      sortable: true,
      render: (row) =>
        row.engineHours === null ? (
          dash
        ) : (
          <span className="tabular-nums">{formatNumber(Math.round(row.engineHours))}</span>
        ),
    },
    {
      key: 'performer',
      mobile: 'meta',
      header: t('maintenance.performer'),
      sortable: true,
      render: (row) => row.vendor ?? dash,
    },
    {
      key: 'cost',
      mobile: 'primary',
      header: t('maintenance.costWithCurrency'),
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">{recordCost(row) ?? dash}</span>
      ),
    },
  ];
  if (!selection) return columns;

  const select: RecordColumn<MaintenanceRecordView> = {
    key: 'select',
    header: (
      <Checkbox
        touchTarget
        checked={selection.allSelected}
        onChange={selection.onToggleAll}
        onClick={(event) => event.stopPropagation()}
        aria-label={t('maintenance.selected', { count: selection.selected.size })}
      />
    ),
    render: (row) => (
      <Checkbox
        touchTarget
        checked={selection.selected.has(row.id)}
        onChange={() => selection.onToggle(row.id)}
        onClick={(event) => event.stopPropagation()}
        aria-label={row.name}
      />
    ),
  };
  return [select, ...columns];
}
