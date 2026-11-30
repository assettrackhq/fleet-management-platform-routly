import type { NotificationCategory, NotificationSeverity } from '@prisma/client';

/**
 * Which events are worth telling someone about, and under which preference
 * category. An event absent from here raises no notification — that is how
 * routine traffic like TRIP_START and every geofence crossing is kept out.
 *
 * This listed five types the product has never emitted (MAINTENANCE_DUE,
 * MAINTENANCE_OVERDUE, SENSOR_DISCONNECT, LOW_BATTERY, TAMPERING) while
 * omitting fuel entirely, so a siphoned tank raised nothing at all.
 */
export const EVENT_CATEGORY_MAP: Record<string, NotificationCategory> = {
  // Speeding violations - always important
  SPEEDING_START: 'speeding',
  SPEEDING_END: 'speeding',

  // Harsh driving events - safety violations
  HARSH_BRAKING: 'harsh',
  HARSH_ACCELERATION: 'harsh',
  HARSH_CORNERING: 'harsh',

  // Geofence alerts - only violations, not simple enter/exit
  // GEOFENCE_ENTER and GEOFENCE_EXIT removed - too noisy
  GEOFENCE_DWELL_MAX: 'geofence', // Overstayed in zone
  GEOFENCE_SPEEDING: 'geofence', // Speeding in restricted zone

  // Fuel: a drain is usually theft, and low fuel strands a vehicle.
  FUEL_DRAIN: 'fuel',
  LOW_FUEL: 'fuel',
};

/**
 * Determine notification severity based on event type and data
 */
export function getSeverity(type: string, data: Record<string, unknown>): NotificationSeverity {
  // Critical events
  if (type === 'FUEL_DRAIN') return 'CRITICAL';
  if (type === 'GEOFENCE_SPEEDING') return 'WARNING';

  // Warning events
  if (type.includes('SPEEDING')) {
    const excessSpeed = (data.excessSpeed as number) || (data.maxExcessSpeed as number) || 0;
    if (excessSpeed > 30) return 'CRITICAL';
    if (excessSpeed > 15) return 'WARNING';
  }

  if (type.includes('HARSH')) return 'WARNING';
  if (type === 'LOW_FUEL') return 'WARNING';
  if (type === 'GEOFENCE_DWELL_MAX') return 'WARNING';

  return 'INFO';
}
