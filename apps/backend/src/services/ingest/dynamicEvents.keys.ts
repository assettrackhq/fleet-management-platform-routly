// TTL for dynamic-event stateful keys (7 days) — mirrors calculator state TTL,
// prevents memory leak from inactive devices.
export const DYN_STATE_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Namespaced state keyspace per stateful dynamic-event trigger. */
export function durationStateKey(eventTypeId: string): string {
  return `dyn:duration:${eventTypeId}`;
}
export function geofenceStateKey(eventTypeId: string): string {
  return `dyn:geofence:${eventTypeId}`;
}

export function isStatefulTrigger(triggerType: string): boolean {
  return triggerType === 'DURATION' || triggerType === 'GEOFENCE';
}
