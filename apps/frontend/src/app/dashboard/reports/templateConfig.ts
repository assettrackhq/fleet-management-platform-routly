import type { TemplateInput } from '@/lib/api/reportTemplates';
import type { ReportTemplate } from '@/lib/api/types';
import { toDateInputValue } from '@/lib/dates';
import { type BuilderState, fitRowGroupBy } from './catalog';
import { DEFAULT_SCHEDULE, type ScheduleValue, toScheduleString } from './components/schedule';
import { buildSavedConfig } from './requests';
import { offersSensorStats, sensorStatColumn, splitColumns } from './sensorStatColumns';
import type { MetricType } from './types';
import { mapRowGroupBy } from './utils';

export interface TemplateDraft {
  name: string;
  description: string;
  period: string;
  recipients: string;
  schedule: ScheduleValue;
  content: BuilderState;
}
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
export function periodRange(period: string) {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - (period === 'LAST_30_DAYS' ? 29 : period === 'YESTERDAY' ? 1 : 6));
  if (period === 'YESTERDAY') to.setDate(to.getDate() - 1);
  return { from: toDateInputValue(from), to: toDateInputValue(to) };
}
export function draftFor(template?: ReportTemplate): TemplateDraft {
  const cfg = template?.config ?? {};
  const reportType = template?.reportType ?? 'OBJECTS';
  const grouping = template?.rowGroupBy;
  const rowGroupBy =
    grouping === 'VEHICLE_GROUP'
      ? 'group'
      : grouping === 'DRIVER'
        ? 'driver'
        : grouping === 'DATE'
          ? 'date'
          : 'vehicle';
  const saved = splitColumns(template?.columns ?? ['tripCount', 'totalDistance']);
  const parts = template?.schedule?.split(':') ?? [];
  const schedule = { ...DEFAULT_SCHEDULE };
  if (parts[0] === 'daily')
    Object.assign(schedule, { frequency: 'daily', time: parts.slice(1).join(':') });
  if (parts[0] === 'weekly' || parts[0] === 'monthly')
    Object.assign(schedule, {
      frequency: parts[0],
      weekday: Number(parts[1]),
      day: Number(parts[1]),
      time: parts.slice(2).join(':'),
    });
  return {
    name: template?.name ?? '',
    description: template?.description ?? '',
    period: template?.defaultPeriod ?? 'LAST_7_DAYS',
    recipients: template?.recipients.join(', ') ?? '',
    schedule,
    content: {
      reportType,
      rowGroupBy: fitRowGroupBy(reportType, rowGroupBy),
      dateRange: periodRange(template?.defaultPeriod ?? 'LAST_7_DAYS'),
      selectedMetrics: saved.metrics as MetricType[],
      selectedSensorStats: saved.stats,
      selectedEventTypes: template?.eventTypes ?? [],
      vehicleIds: strings(cfg.vehicleIds),
      groupIds: strings(cfg.groupIds),
      driverIds: strings(cfg.driverIds),
      geofenceIds: strings(cfg.geofenceIds),
      geofenceMode: cfg.geofenceMode === 'outside' ? 'outside' : 'inside',
      severities: strings(cfg.severities),
      minValue: typeof cfg.minValue === 'number' ? cfg.minValue : undefined,
    },
  };
}
/** An objects template's saved columns: the metrics, then the sensor figures a per-vehicle report can carry. */
function objectsColumns(content: BuilderState): string[] {
  if (content.reportType !== 'OBJECTS') return [];
  const stats = offersSensorStats(content.reportType, content.rowGroupBy)
    ? content.selectedSensorStats.map(sensorStatColumn)
    : [];
  return [...content.selectedMetrics, ...stats];
}
export function templateInput(draft: TemplateDraft, template?: ReportTemplate): TemplateInput {
  const config = {
    ...buildSavedConfig(draft.content),
    ...(draft.content.reportType === 'MAINTENANCE' && template?.config.performerIds
      ? { performerIds: template.config.performerIds }
      : {}),
    ...(template?.config.format ? { format: template.config.format } : {}),
  };
  return {
    name: draft.name.trim(),
    description: draft.description.trim() || null,
    reportType: draft.content.reportType,
    rowGroupBy: mapRowGroupBy(draft.content.reportType, draft.content.rowGroupBy),
    columns: objectsColumns(draft.content),
    eventTypes: draft.content.reportType === 'EVENTS' ? draft.content.selectedEventTypes : [],
    defaultPeriod: draft.period,
    config,
    schedule: toScheduleString(draft.schedule),
    recipients: draft.recipients.split(/[,\s]+/).filter(Boolean),
  };
}
