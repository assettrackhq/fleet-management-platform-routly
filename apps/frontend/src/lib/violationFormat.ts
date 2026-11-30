import type { ParseKeys } from 'i18next';
import type { DrivingViolation } from '@/lib/api';

export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

const SEVERITY_LABEL: Record<(typeof SEVERITIES)[number], ParseKeys> = {
  LOW: 'alerts.severity.LOW',
  MEDIUM: 'alerts.severity.MEDIUM',
  HIGH: 'alerts.severity.HIGH',
  CRITICAL: 'alerts.severity.CRITICAL',
};

/** The API sends the enum (`HIGH`); people read the word. */
export function severityLabelKey(severity: string): ParseKeys {
  return SEVERITY_LABEL[severity as (typeof SEVERITIES)[number]] ?? 'alerts.severity.LOW';
}

/** Feed rows carry no unit (value only) — derive it from the slug. */
export function unitForCriterion(slug: string): string {
  if (slug === 'speeding') return 'km/h';
  if (slug.startsWith('harsh-')) return 'g';
  if (slug === 'idle') return 's';
  return '';
}

export function formatMagnitude(row: Pick<DrivingViolation, 'criterion' | 'value'>): string {
  const unit = unitForCriterion(row.criterion.slug);
  const value = Math.round(row.value * 10) / 10;
  return unit ? `${value} ${unit}` : String(value);
}

/**
 * The SDK leaves feed rows open (`& { [key: string]: unknown }`), so every
 * named field reads back as unknown. One laid-out cast per row keeps the
 * table usages honest without repeating it.
 */
export interface FlatViolation {
  id: string;
  dateTime: string;
  endTime: string | null;
  vehicle: { id: string; name: string | null };
  driver: { id: string; name: string | null } | null;
  criterion: { slug: string; name: string };
  severity: string;
  value: number;
  weight: number;
  cost: number;
  durationSec: number;
  distanceKm: number;
  /** The activity the violation is; its replay page when no trip covers it. */
  activityId: string;
  /** The logbook trip it began in, null outside one. */
  tripId: string | null;
}

export function flattenViolation(row: DrivingViolation): FlatViolation {
  return row as unknown as FlatViolation;
}

export type ViolationColumnId =
  | 'begin'
  | 'end'
  | 'vehicle'
  | 'driver'
  | 'criterion'
  | 'duration'
  | 'magnitude'
  | 'distance'
  | 'weight'
  | 'cost'
  | 'fromAddr'
  | 'toAddr';

/** Header and chooser labels per feed column. */
export const COLUMN_LABEL: Record<ViolationColumnId, ParseKeys> = {
  begin: 'driving.start',
  end: 'driving.end',
  vehicle: 'common.vehicle',
  driver: 'common.driver',
  criterion: 'driving.violation',
  duration: 'common.duration',
  magnitude: 'driving.magnitude',
  distance: 'driving.distance',
  weight: 'driving.weight',
  cost: 'driving.cost',
  fromAddr: 'driving.fromAddress',
  toAddr: 'driving.toAddress',
};
