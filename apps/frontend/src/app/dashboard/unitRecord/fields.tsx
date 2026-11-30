import type { ReactNode } from 'react';
import { RelatedChip } from '@/components/records';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';

/** The pieces both descriptions of a unit are assembled from. */

export function coords(lat?: number | null, lon?: number | null): string | undefined {
  if (typeof lat !== 'number' || typeof lon !== 'number') return undefined;
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

export function dateTime(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : formatDateTime(date, DATETIME_SECONDS);
}

/**
 * The driver as a chip opening their own record when the unit reports an id
 * for them, their bare name when it reports only that, and nothing at all
 * when it reports neither — which the field itself reads as a dash.
 */
export function driverField(name?: string, id?: string): ReactNode {
  if (!name) return undefined;
  if (!id) return name;
  return <RelatedChip type="driver" id={id} label={name} />;
}
