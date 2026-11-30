import type { ParseKeys } from 'i18next';
import type { EcoComponents, EcoTotals, SeverityLevel } from '@/lib/api';

/** Map an EcoScore (0–100) to a traffic-light severity (matches backend thresholds). */
export function scoreToSeverity(score: number | null): SeverityLevel | null {
  if (score === null) return null;
  if (score >= 80) return 'Green';
  if (score >= 60) return 'Yellow';
  return 'Red';
}

/** Tailwind text color class for a severity level. */
export function severityTextClass(level: SeverityLevel | null): string {
  switch (level) {
    case 'Green':
      return 'text-success';
    case 'Yellow':
      return 'text-warning';
    case 'Red':
      return 'text-error';
    default:
      return 'text-muted-foreground';
  }
}

/** Tailwind badge (bg + text) classes for a severity level. */
export function severityBadgeClass(level: SeverityLevel | null): string {
  switch (level) {
    case 'Green':
      return 'bg-success/12 text-success';
    case 'Yellow':
      return 'bg-warning/12 text-warning';
    case 'Red':
      return 'bg-error/12 text-error';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

/** Format a 0–100 score, or an em-dash when absent. */
export function formatScore(score: number | null | undefined): string {
  return score === null || score === undefined ? '—' : score.toFixed(0);
}

/**
 * Past this no road vehicle burns fuel; a figure above it is a sensor that
 * jumps, not a thirsty truck. One probe reporting 888 L over 57 km made a
 * whole fleet's efficiency read 1,567.8 L/100km.
 */
// note: a ceiling on the fleet figure only — one bad probe still hides the
// good ones behind "—"; dropping implausible trips at ingest is the real fix.
const MAX_PLAUSIBLE_L_PER_100KM = 150;

/** Fuel efficiency in L/100km derived from summed totals (null when unknown or implausible). */
export function fuelEfficiency(totals: EcoTotals | null | undefined): number | null {
  if (!totals || totals.fuelConsumedLiters === null) return null;
  // Over the distance those litres were actually burnt, not the fleet's whole
  // distance: where most vehicles have no fuel sensor, dividing by their
  // kilometres too reported 11.7 L/100km where the fuel page said 82.6.
  const km = totals.fuelDistanceKm ?? totals.distanceKm;
  if (km <= 0) return null;
  const rate = (totals.fuelConsumedLiters / km) * 100;
  return rate > MAX_PLAUSIBLE_L_PER_100KM ? null : rate;
}

/** Idle minutes derived from summed totals. */
export function idleMinutes(totals: EcoTotals | null | undefined): number {
  return totals ? Math.round(totals.idleSec / 60) : 0;
}

/** Total harsh events (accel + brake + corner). */
export function harshTotal(totals: EcoTotals | null | undefined): number {
  if (!totals) return 0;
  return totals.harshAccelCount + totals.harshBrakeCount + totals.harshCornerCount;
}

/** Harsh events per 100 km, null when no distance. */
export function harshEventRate(totals: EcoTotals | null | undefined): number | null {
  if (!totals || totals.distanceKm <= 0) return null;
  return (harshTotal(totals) / totals.distanceKm) * 100;
}

/** Catalogue keys, not names: a name in this file is a name in one language. */
export const COMPONENT_LABEL_KEYS: Record<keyof EcoComponents, ParseKeys> = {
  fuel: 'events.ecoComponents.fuel',
  idling: 'events.ecoComponents.idling',
  harsh: 'events.ecoComponents.harsh',
  speeding: 'events.ecoComponents.speeding',
  rpm: 'events.ecoComponents.rpm',
};

export const COMPONENT_ORDER: (keyof EcoComponents)[] = [
  'fuel',
  'idling',
  'harsh',
  'speeding',
  'rpm',
];
