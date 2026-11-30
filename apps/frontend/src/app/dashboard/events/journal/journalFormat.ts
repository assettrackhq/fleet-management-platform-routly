import type { TFunction } from 'i18next';
import { recordHref } from '@/components/records';
import type { JournalRow } from '@/lib/api';
import { formatNumber } from '@/lib/locale';

/** One key per row across sources: an activity and an event never share it. */
export const journalRowKey = (row: Pick<JournalRow, 'source' | 'id'>) => `${row.source}:${row.id}`;

/** The record page a row opens: its own, or for an alert the event that raised it. */
export function journalRecordRef(
  row: Pick<JournalRow, 'source' | 'id' | 'eventId'>
): { type: 'activity' | 'event'; id: string } | null {
  if (row.source === 'activity') return { type: 'activity', id: row.id };
  if (row.source === 'event') return { type: 'event', id: row.id };
  return row.eventId ? { type: 'event', id: row.eventId } : null;
}

export function journalHref(row: JournalRow): string | undefined {
  const ref = journalRecordRef(row);
  return ref ? recordHref(ref.type, ref.id) : undefined;
}

const numberAt = (metrics: Record<string, unknown>, ...keys: string[]) => {
  for (const key of keys) {
    const value = metrics[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
};

/**
 * The one figure a row carries beyond its type: the speed over a limit, a
 * volume, a sensor reading. Null when it carries none.
 */
export function journalValue(t: TFunction, row: JournalRow): string | null {
  const metrics = row.metrics;
  const speed = numberAt(metrics, 'maxSpeed', 'speed');
  const limit = numberAt(metrics, 'speedLimit', 'limit', 'threshold');
  if (speed !== null && limit !== null && row.type !== 'trip') {
    return t('journal.value.speed', { speed: Math.round(speed), limit: Math.round(limit) });
  }
  const volume = numberAt(metrics, 'volume', 'fillAmount', 'drainAmount');
  if (volume !== null) {
    return t('journal.value.litres', {
      volume: formatNumber(volume, { maximumFractionDigits: 1 }),
    });
  }
  const value = numberAt(metrics, 'value');
  return value === null ? null : formatNumber(value, { maximumFractionDigits: 2 });
}

/** Where it happened: the geofence it names, else the coordinates it carries. */
export function journalPlace(row: JournalRow): string | null {
  if (row.Geofence) return row.Geofence.name;
  if (row.lat != null && row.lon != null) return `${row.lat.toFixed(4)}, ${row.lon.toFixed(4)}`;
  return null;
}
