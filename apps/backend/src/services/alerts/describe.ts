/**
 * How an event reads to a person.
 *
 * Lifted out of `NotificationService` so the alert panel, the per-user inbox
 * and any future channel describe the same event the same way. Two independent
 * phrasings of "fuel drain" would be a support ticket waiting to happen.
 */

export interface DescribableEvent {
  type: string;
  data?: Record<string, unknown>;
}

export interface EventDescription {
  title: string;
  message: string;
}

export function describeEvent(event: DescribableEvent, vehicleName: string): EventDescription {
  return {
    title: getTitle(event.type, vehicleName),
    message: getMessage(event.type, event.data ?? {}),
  };
}

/**
 * Generate notification title based on event type
 */
export function getTitle(type: string, vehicleName: string): string {
  const titles: Record<string, string> = {
    SPEEDING_START: `Speeding: ${vehicleName}`,
    SPEEDING_END: `Speeding Ended: ${vehicleName}`,
    HARSH_BRAKING: `Harsh Braking: ${vehicleName}`,
    HARSH_ACCELERATION: `Harsh Acceleration: ${vehicleName}`,
    HARSH_CORNERING: `Harsh Cornering: ${vehicleName}`,
    IDLE_START: `Idle Started: ${vehicleName}`,
    IDLE_END: `Idle Ended: ${vehicleName}`,
    GEOFENCE_ENTER: `Geofence Enter: ${vehicleName}`,
    GEOFENCE_EXIT: `Geofence Exit: ${vehicleName}`,
    GEOFENCE_DWELL_MIN: `Geofence Dwell Alert: ${vehicleName}`,
    GEOFENCE_DWELL_MAX: `Geofence Overtime: ${vehicleName}`,
    GEOFENCE_SPEEDING: `Speeding in Zone: ${vehicleName}`,
    TRIP_START: `Trip Started: ${vehicleName}`,
    TRIP_END: `Trip Completed: ${vehicleName}`,
    DOCUMENT_EXPIRING: `Document expiring: ${vehicleName}`,
    DOCUMENT_EXPIRED: `Document expired: ${vehicleName}`,
    FUEL_DRAIN: `Fuel Drain: ${vehicleName}`,
    FUEL_FILL: `Refuelled: ${vehicleName}`,
    LOW_FUEL: `Low Fuel: ${vehicleName}`,
    MAINTENANCE_DUE: `Service Due: ${vehicleName}`,
    MAINTENANCE_OVERDUE: `Service Overdue: ${vehicleName}`,
    OFFLINE_START: `Offline: ${vehicleName}`,
  };
  return titles[type] || `Event: ${vehicleName}`;
}

/**
 * Generate notification message based on event type and data
 */
export function getMessage(type: string, data: Record<string, unknown>): string {
  switch (type) {
    case 'SPEEDING_START':
      return `Speed ${data.speed} km/h (limit: ${data.threshold} km/h)`;

    case 'SPEEDING_END':
      return `Max speed ${data.maxSpeed} km/h, duration ${formatDuration(data.duration as number)}`;

    // The g-force is what the tracker measured, and most of them do not
    // measure it: every harsh alert from such a tracker would read "G-force:
    // N/A", a line whose only content is that there is no content. Say what
    // happened instead, and add the figure where there is one. The later
    // branches of this function already work this way.
    case 'HARSH_BRAKING':
    case 'HARSH_ACCELERATION':
    case 'HARSH_CORNERING': {
      const manoeuvre = {
        HARSH_BRAKING: 'Braked hard',
        HARSH_ACCELERATION: 'Accelerated hard',
        HARSH_CORNERING: 'Cornered hard',
      }[type] as string;
      // Trackers report the raw sensor as `harshValue`; the normalised
      // `gForce` exists only where a pipeline mapped it. Read either.
      const g = typeof data.gForce === 'number' ? data.gForce : data.harshValue;
      return typeof g === 'number' ? `${manoeuvre} — ${g.toFixed(2)} g` : manoeuvre;
    }

    case 'IDLE_START':
      return 'Engine idle detected';

    case 'IDLE_END':
      return `Idle duration: ${formatDuration(data.duration as number)}`;

    case 'GEOFENCE_ENTER':
      return `Entered zone: ${data.geofenceName || 'Unknown'}`;

    case 'GEOFENCE_EXIT':
      return `Exited zone: ${data.geofenceName || 'Unknown'}`;

    case 'GEOFENCE_DWELL_MIN':
      return `In zone ${data.geofenceName || 'Unknown'} for ${data.dwellMinutes} minutes`;

    case 'GEOFENCE_DWELL_MAX':
      return `Exceeded dwell time in ${data.geofenceName || 'Unknown'}`;

    case 'GEOFENCE_SPEEDING':
      return `Speed ${data.speed || data.currentSpeed} km/h in ${data.geofenceName || 'zone'}`;

    case 'TRIP_START':
      return 'Trip has started';

    case 'OFFLINE_START':
      return typeof data.thresholdMinutes === 'number'
        ? `No data for more than ${data.thresholdMinutes} min`
        : 'No data from the tracker';

    case 'TRIP_END': {
      const distance = ((data.distance as number) || 0).toFixed(1);
      return `Distance: ${distance} km, duration: ${formatDuration(data.duration as number)}`;
    }

    case 'FUEL_DRAIN': {
      const volume = typeof data.volume === 'number' ? `${data.volume.toFixed(1)} L` : 'Fuel';
      return `${volume} lost — check for a siphon or a leak`;
    }

    case 'FUEL_FILL':
      return typeof data.volume === 'number' ? `${data.volume.toFixed(1)} L added` : 'Refuelled';

    case 'LOW_FUEL':
      return typeof data.value === 'number'
        ? `Fuel at ${Math.round(data.value)}% (below ${data.threshold ?? 0}%)`
        : 'Fuel level is low';

    // The reminder pass puts the plan and the leading leg in `data`, with
    // `amount` already phrased ("1,200 km", "3 days") so this does not have to
    // know what a leg is.
    case 'MAINTENANCE_DUE':
    case 'MAINTENANCE_OVERDUE': {
      const plan = typeof data.planName === 'string' ? data.planName : 'Service';
      const overdue = type === 'MAINTENANCE_OVERDUE';
      if (typeof data.amount !== 'string') return `${plan} is ${overdue ? 'overdue' : 'due soon'}`;
      return overdue ? `${plan} overdue by ${data.amount}` : `${plan} due in ${data.amount}`;
    }
    case 'DOCUMENT_EXPIRING':
    case 'DOCUMENT_EXPIRED': {
      const action = type === 'DOCUMENT_EXPIRED' ? 'expired' : 'expires';
      return typeof data.label === 'string' && typeof data.expiry === 'string'
        ? `The ${data.label} ${action} on ${data.expiry}`
        : 'A document needs attention';
    }

    default:
      return 'Event occurred';
  }
}

/**
 * Format duration in seconds to human readable string
 */
function formatDuration(seconds: number | undefined): string {
  if (!seconds) return '0s';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
