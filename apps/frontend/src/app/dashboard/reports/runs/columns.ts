import { capturedSensorValuesOf } from '@routly/shared';
import type { ParseKeys, TFunction } from 'i18next';
import type { RecordColumn } from '@/components/records';
import type { ReportResponse, ReportRow } from '@/lib/api/types';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { DATE_NUMERIC, DATETIME_SECONDS, formatDateTime, formatNumber } from '@/lib/locale';

const hidden = new Set([
  'id',
  'name',
  'groupKey',
  'groupName',
  'criterion',
  'endTimestamp',
  'data',
  'criteria',
]);
const formatters: Record<string, (value: number) => string> = {
  totalDistance: formatDistance,
  distanceKm: formatDistance,
  maxSpeed: formatSpeed,
  duration: formatDuration,
  durationSec: formatDuration,
  totalIdleDuration: (value) => formatDuration(value * 60),
};
export function flattenRows(report: ReportResponse): ReportRow[] {
  return report.rows.map((row) => {
    const flat = { ...row };
    if (!['EVENTS', 'VIOLATIONS'].includes(report.reportType)) flat.groupLabel = row.name;
    const criteria = row.criteria;
    if (criteria && typeof criteria === 'object') {
      for (const [slug, cell] of Object.entries(criteria)) {
        if (cell && typeof cell === 'object') {
          for (const [part, value] of Object.entries(cell))
            flat[`criteria.${slug}.${part}`] = value;
        }
      }
    }
    for (const [type, cell] of Object.entries(capturedSensorValuesOf(row.data) ?? {}))
      flat[`sensor.${type}`] = cell?.value ?? null;
    return flat;
  });
}
export function resultColumns(
  rows: ReportRow[],
  t: TFunction,
  eventLabel: (type: string) => string
): RecordColumn<ReportRow>[] {
  const keys = [...new Set(rows.flatMap(Object.keys))].filter(
    (key) => !hidden.has(key) && !key.endsWith('Id')
  );
  if (keys.includes('groupLabel')) {
    keys.splice(keys.indexOf('groupLabel'), 1);
    keys.unshift('groupLabel');
  }
  return keys.map((key) => ({
    key,
    sortable: true,
    header: t(`reports.columns.${key}` as ParseKeys, {
      defaultValue: key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[._-]/g, ' '),
    }),
    render: (row) => {
      const value = row[key];
      if (value === null || value === undefined) return t('reports.none');
      if (typeof value === 'number') {
        if (formatters[key]) return formatters[key](value);
        const money = key.startsWith('cost');
        const number = formatNumber(value, {
          minimumFractionDigits: money ? 2 : 0,
          maximumFractionDigits: 2,
        });
        return money && typeof row.currency === 'string' ? `${number} ${row.currency}` : number;
      }
      if (typeof value !== 'string') return t('reports.none');
      if (key === 'eventType') return eventLabel(value);
      if (key === 'severity')
        return t(`alerts.severity.${value}` as ParseKeys, { defaultValue: value });
      if (key === 'timestamp' || key === 'date') {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
          ? value
          : formatDateTime(date, key === 'date' ? DATE_NUMERIC : DATETIME_SECONDS);
      }
      return value;
    },
  }));
}
