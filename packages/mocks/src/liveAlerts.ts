import { groups, vehicles } from './data';
import { fixtureUuid } from './fixtureUuid';
import { lazy } from './lazy';
import { minutesAgo } from './liveSupport';
import { geofences } from './operations';
import { getVehicleEvents } from './planEvents';

export type AlertStatus = 'NEW' | 'ACKNOWLEDGED' | 'RESOLVED';

const ALERT_KINDS = [
  {
    ruleName: 'Speeding over 20 km/h',
    type: 'SPEEDING_START',
    title: 'Speeding',
    message: 'Speed 96 km/h in a 70 zone',
    severity: 'HIGH' as const,
  },
  {
    ruleName: 'Harsh braking, city centre',
    type: 'HARSH_BRAKING',
    title: 'Harsh braking',
    message: 'Braked hard twice within a minute',
    severity: 'MEDIUM' as const,
  },
  {
    ruleName: 'Fuel drop while parked',
    type: 'FUEL_DRAIN',
    title: 'Fuel drop',
    message: 'Fuel fell 38 L with the engine off',
    severity: 'CRITICAL' as const,
  },
  {
    ruleName: 'Left the depot after hours',
    type: 'GEOFENCE_EXIT',
    title: 'Left the depot',
    message: 'Left Magazyn Główny at 23:41',
    severity: 'LOW' as const,
  },
];

const ALERT_COUNT = 24;

/** Each kind's events, newest first, dealt in turn so the screen shows every kind. */
function raisedEvents() {
  const byKind = ALERT_KINDS.map((kind) =>
    getVehicleEvents().filter((event) => event.type === kind.type)
  );
  return Array.from({ length: ALERT_COUNT }, (_, index) => {
    const kindIndex = index % ALERT_KINDS.length;
    const event = byKind[kindIndex][Math.floor(index / ALERT_KINDS.length)];
    return event ? { event, kind: ALERT_KINDS[kindIndex], kindIndex } : null;
  }).filter((row) => row !== null);
}

/**
 * Alerts, raised from the events `/v1/events/:id` serves, so each one opens
 * its own event, on its own vehicle.
 *
 * Statuses are spread deliberately: an alerts screen where everything is new
 * shows the list but not the workflow, and the tabs above it would all read
 * zero but one.
 */
export const getAlerts = lazy(() =>
  raisedEvents().map(({ event, kind, kindIndex }, index) => {
    const vehicle = vehicles.find((row) => row.id === event.vehicleId);
    if (!vehicle) throw new Error(`event ${event.id} has no vehicle`);
    const status: AlertStatus = index < 9 ? 'NEW' : index < 17 ? 'ACKNOWLEDGED' : 'RESOLVED';
    const isHandled = status !== 'NEW';
    return {
      id: fixtureUuid(`alert_demo_${index}`),
      vehicleId: vehicle.id,
      eventId: event.id,
      type: kind.type,
      severity: kind.severity,
      title: kind.title,
      message: kind.message,
      status,
      timestamp: minutesAgo(12 + index * 37),
      acknowledgedAt: isHandled ? minutesAgo(6 + index * 31) : null,
      acknowledgedBy: isHandled ? 'Anna Kowalska' : null,
      resolvedAt: status === 'RESOLVED' ? minutesAgo(index * 19) : null,
      resolvedBy: status === 'RESOLVED' ? 'Anna Kowalska' : null,
      Vehicle: { id: vehicle.id, name: vehicle.name, plateNumber: vehicle.plateNumber },
      Action: { id: fixtureUuid(`action_demo_${kindIndex}`), name: kind.ruleName },
      deliveries: [
        { channel: 'IN_APP' as const, status: 'SENT' as const, error: null },
        ...(kind.severity === 'CRITICAL'
          ? [{ channel: 'EMAIL' as const, status: 'SENT' as const, error: null }]
          : []),
      ],
    };
  })
);

export type DemoAlert = ReturnType<typeof getAlerts>[number];

/**
 * The actions the alerts above were raised by, so the screens explain each
 * other. `slug` names the event type each hangs off; the handler resolves it.
 */
export const demoEventActions = ALERT_KINDS.map((kind, index) => ({
  id: fixtureUuid(`action_demo_${index}`),
  slug: ['speeding', 'harsh_braking', 'fuel_drain', 'geofence_exit'][index],
  name: kind.ruleName,
  trigger: 'START' as const,
  messageTemplate: null,
  severity: kind.severity,
  vehicleIds: [] as string[],
  groupIds: index === 3 ? [groups[0].id] : [],
  geofenceIds: index === 3 ? [geofences[0].id] : [],
  notifyInApp: true,
  notifyEmail: index < 2,
  notifyWebhook: index === 2,
  notifyPush: index === 0,
  dedupeWindowSec: [300, 600, 900, 1800][index],
  isEnabled: index !== 3,
}));
