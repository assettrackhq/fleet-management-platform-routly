import i18n from '@/i18n';
import { EVENT_TYPE_KEYS, type Event, type EventType } from '@/types';
import { formatDuration } from './format';

/**
 * Reading an event.
 *
 * An event carries a type and a free-form `data` payload — no severity, no
 * description, no address. Rendering `event.severity` or `event.description`
 * would leave every row grey and blank under its title.
 * What is worth saying comes out of `data`, which each producer fills
 * differently.
 */

export type EventTone = 'critical' | 'warning' | 'neutral';

const TONES: Partial<Record<EventType, EventTone>> = {
  FUEL_DRAIN: 'critical',
  GEOFENCE_SPEEDING: 'critical',
  SPEEDING_START: 'warning',
  HARSH_ACCELERATION: 'warning',
  HARSH_BRAKING: 'warning',
  HARSH_CORNERING: 'warning',
  LOW_FUEL: 'warning',
  GEOFENCE_DWELL_MAX: 'warning',
  GEOFENCE_DWELL_MIN: 'warning',
};

export function eventTone(type: EventType): EventTone {
  return TONES[type] ?? 'neutral';
}

export function eventLabel(type: EventType): string {
  const key = EVENT_TYPE_KEYS[type];
  return key ? i18n.t(key as 'alerts.types.stop') : type;
}

const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

/** One line under the title: what actually happened. */
export function describeEvent(event: Event): string | null {
  const data = event.data ?? {};
  const parts: string[] = [];

  const speed = num(data.maxSpeed) ?? num(data.speed) ?? num(data.currentSpeed);
  const limit = num(data.threshold) ?? num(data.limit) ?? num(data.zoneSpeedLimit);
  if (speed !== undefined) {
    parts.push(
      limit !== undefined
        ? i18n.t('alerts.speedInZone', { speed: Math.round(speed), limit: Math.round(limit) })
        : `${Math.round(speed)} km/h`
    );
  }

  const distance = num(data.distance);
  if (distance !== undefined && distance > 0) parts.push(`${distance.toFixed(1)} km`);

  // The calculators call it `duration`; the trigger engine `durationSeconds`.
  const duration = num(data.duration) ?? num(data.durationSeconds);
  if (duration !== undefined && duration > 0) parts.push(formatDuration(duration));

  const volume = num(data.fillAmount) ?? num(data.drainAmount) ?? num(data.volume);
  if (volume !== undefined && volume > 0) parts.push(`${volume.toFixed(1)} L`);

  const zone = str(data.geofenceName);
  if (zone) parts.push(zone);

  // A threshold trigger states itself: LOW_FUEL is `value` against `threshold`.
  if (parts.length === 0) {
    const value = num(data.value);
    const parameter = str(data.parameter);
    if (value !== undefined) {
      parts.push(parameter ? `${parameter} ${value}` : String(value));
    }
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}
