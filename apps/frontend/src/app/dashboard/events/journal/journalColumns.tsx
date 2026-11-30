import type { TFunction } from 'i18next';
import { MessageSquare } from 'lucide-react';
import type { RecordColumn } from '@/components/records';
import { RelatedChip } from '@/components/records';
import { capturedSensorColumns, sensorStatColumns } from '@/components/records/detail';
import { SEVERITY_TONE } from '@/lib/alertTone';
import type { JournalRow, Severity } from '@/lib/api';
import { formatDuration } from '@/lib/formatters';
import { formatDateTime, formatTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { JournalTypeChip } from './JournalTypeChip';
import { journalHref, journalPlace, journalValue } from './journalFormat';
import type { JournalTypes } from './useJournalTypes';

/** The journal's id in the column preferences. */
export const JOURNAL_TABLE_ID = 'events-journal';

const muted = (text: string | null | undefined) =>
  text ? <span>{text}</span> : <span className="text-muted-foreground">—</span>;

const figure = (text: string) => <span className="whitespace-nowrap tabular-nums">{text}</span>;

/**
 * The journal's columns. The start is the row's link to its full page — the
 * activity or the event, replayed on the map — and a row click opens it in
 * the panel. Severity and state read as chips; the rest as plain figures.
 */
export function buildJournalColumns(t: TFunction, types: JournalTypes): RecordColumn<JournalRow>[] {
  return [
    {
      key: 'begin',
      mobile: 'primary',
      header: t('journal.columns.begin'),
      render: (row) =>
        figure(`${formatDateTime(new Date(row.begin))} ${formatTime(new Date(row.begin))}`),
      href: journalHref,
    },
    {
      key: 'end',
      mobile: 'hidden',
      header: t('journal.columns.end'),
      render: (row) =>
        row.end ? (
          <span className="whitespace-nowrap tabular-nums text-muted-foreground">
            {formatTime(new Date(row.end))}
          </span>
        ) : (
          muted(null)
        ),
    },
    {
      key: 'duration',
      mobile: 'hidden',
      header: t('journal.columns.duration'),
      align: 'right',
      render: (row) =>
        row.durationS === null ? muted(null) : figure(formatDuration(row.durationS)),
    },
    {
      key: 'type',
      mobile: 'title',
      header: t('journal.columns.type'),
      render: (row) => <JournalTypeChip row={row} types={types} />,
    },
    {
      key: 'vehicle',
      mobile: 'primary',
      header: t('journal.columns.vehicle'),
      render: (row) => <RelatedChip type="vehicle" id={row.vehicleId} label={row.Vehicle.name} />,
    },
    {
      key: 'driver',
      mobile: 'meta',
      header: t('journal.columns.driver'),
      render: (row) => muted(row.Driver?.name),
    },
    {
      key: 'place',
      mobile: 'primary',
      header: t('journal.columns.place'),
      render: (row) => muted(journalPlace(row)),
    },
    {
      key: 'severity',
      mobile: 'status',
      header: t('journal.columns.severity'),
      render: (row) =>
        row.severity && row.severity in SEVERITY_TONE ? (
          <span
            className={cn(
              'whitespace-nowrap rounded-md px-2 py-0.5 text-xs',
              SEVERITY_TONE[row.severity as Severity].chip
            )}
          >
            {t(`alerts.severity.${row.severity as Severity}`)}
          </span>
        ) : (
          muted(null)
        ),
    },
    {
      key: 'value',
      mobile: 'hidden',
      header: t('journal.columns.value'),
      render: (row) => muted(journalValue(t, row)),
    },
    {
      key: 'state',
      mobile: 'meta',
      header: t('journal.columns.state'),
      render: (row) =>
        row.source === 'alert' ? (
          <span
            className={cn(
              'whitespace-nowrap rounded-md px-2 py-0.5 text-xs',
              row.status === 'NEW' ? 'bg-warning/12 text-warning' : 'bg-muted text-muted-foreground'
            )}
          >
            {t(`journal.state.alert.${row.status as 'NEW' | 'ACKNOWLEDGED' | 'RESOLVED'}`)}
          </span>
        ) : row.active ? (
          <span className="whitespace-nowrap rounded-md bg-success/12 px-2 py-0.5 text-xs text-success">
            {t('journal.state.active')}
          </span>
        ) : (
          <span className="text-muted-foreground">{t('journal.state.closed')}</span>
        ),
    },
    {
      key: 'notes',
      mobile: 'hidden',
      header: t('journal.columns.notes'),
      align: 'right',
      render: (row) =>
        row.notesCount > 0 ? (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <MessageSquare className="size-3.5 text-muted-foreground" aria-hidden="true" />
            {row.notesCount}
          </span>
        ) : null,
    },
    {
      key: 'source',
      mobile: 'hidden',
      header: t('journal.columns.source'),
      defaultVisible: false,
      render: (row) => (
        <span className="text-muted-foreground">{t(`journal.source.${row.source}`)}</span>
      ),
    },
    ...sensorStatColumns<JournalRow>(t),
    ...capturedSensorColumns<JournalRow>(t),
  ];
}
