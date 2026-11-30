import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { type RecordColumn, recordHref } from '@/components/records';
import { Button } from '@/components/ui';
import type { ReportTemplate } from '@/lib/api/types';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { LatestRun } from '../runs/LatestRun';

const TYPE_KEYS = {
  OBJECTS: 'reports.pivot',
  EVENTS: 'reports.eventList',
  DRIVING_SCORE: 'reports.drivingScore',
  VIOLATIONS: 'reports.violationsReport',
  MAINTENANCE: 'reports.maintenanceReport',
} as const;
function scheduleText(schedule: string | null, t: TFunction): string {
  if (!schedule) return t('reports.notScheduled');
  const [frequency, day, hour, minute] = schedule.split(':');
  if (frequency === 'daily') return t('reports.dailyAt', { time: `${day}:${hour}` });
  if (frequency === 'monthly') return t('reports.monthlyAt', { day, time: `${hour}:${minute}` });
  const weekdays = [
    'reports.monday',
    'reports.tuesday',
    'reports.wednesday',
    'reports.thursday',
    'reports.friday',
    'reports.saturday',
    'reports.sunday',
  ] as const;
  return t('reports.weeklyAt', {
    day: t(weekdays[Number(day) - 1] ?? weekdays[0]),
    time: `${hour}:${minute}`,
  });
}
function periodText(period: string | null | undefined, t: TFunction): string {
  return period === 'YESTERDAY'
    ? t('reports.yesterday')
    : period === 'LAST_30_DAYS'
      ? t('reports.last30Days')
      : t('reports.last7Days');
}
interface TemplateActions {
  duplicate: (row: ReportTemplate) => void;
  remove: (row: ReportTemplate) => void;
  pending: boolean;
  timeZone: string;
}
export function templateColumns(
  t: TFunction,
  actions: TemplateActions
): RecordColumn<ReportTemplate>[] {
  const column = (
    key: string,
    header: string,
    render: (row: ReportTemplate) => ReactNode
  ): RecordColumn<ReportTemplate> => ({ key, header, render });
  const name = column('name', t('reports.name'), (row) => (
    <span className="flex items-center gap-2">
      {row.name}
      {row.isDefault && (
        <span className="rounded bg-info/12 px-2 py-1 text-xs text-info">
          {t('reports.system')}
        </span>
      )}
    </span>
  ));
  name.href = (row) => recordHref('report-template', row.id);
  return [
    name,
    column('type', t('reports.reportType'), (row) => t(TYPE_KEYS[row.reportType])),
    column('scope', t('reports.scope'), (row) => {
      const count = (key: string) => (Array.isArray(row.config[key]) ? row.config[key].length : 0);
      return ['vehicleIds', 'groupIds', 'driverIds'].some((key) => count(key) > 0)
        ? t('reports.scopeSummary', {
            units: count('vehicleIds'),
            groups: count('groupIds'),
            drivers: count('driverIds'),
          })
        : t('reports.allFleet');
    }),
    column('period', t('reports.period'), (row) => periodText(row.defaultPeriod, t)),
    column('schedule', t('reports.schedule'), (row) => (
      <span title={actions.timeZone}>
        {scheduleText(row.schedule, t)}
        {row.schedule && (
          <span className="block text-xs text-muted-foreground">{actions.timeZone}</span>
        )}
      </span>
    )),
    column(
      'recipients',
      t('reports.recipients'),
      (row) => row.recipients.join(', ') || t('reports.none')
    ),
    column('lastRun', t('reports.lastRun'), (row) => (
      <LatestRun templateId={row.id} timeZone={actions.timeZone} />
    )),
    column('owner', t('reports.owner'), (row) =>
      row.isDefault
        ? t('reports.system')
        : (row.owner?.name ?? row.owner?.email ?? t('reports.none'))
    ),
    column('updated', t('reports.updated'), (row) =>
      formatDateTime(new Date(row.updatedAt), { ...DATETIME_SECONDS, timeZone: actions.timeZone })
    ),
    column('actions', t('reports.actions'), (row) => (
      <div className="flex gap-1">
        <Button
          variant="ghost"
          className="min-h-11"
          disabled={actions.pending}
          onClick={(event) => {
            event.stopPropagation();
            actions.duplicate(row);
          }}
        >
          {t('reports.duplicate')}
        </Button>
        {row.canEdit && (
          <Button
            variant="ghost"
            className="min-h-11"
            disabled={actions.pending}
            onClick={(event) => {
              event.stopPropagation();
              actions.remove(row);
            }}
          >
            {t('reports.delete')}
          </Button>
        )}
      </div>
    )),
  ];
}
