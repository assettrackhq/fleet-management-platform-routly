import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';
import type { CursorResponse } from './types';

type AlertStatus = 'NEW' | 'ACKNOWLEDGED' | 'RESOLVED';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
type AlertChannel = 'IN_APP' | 'EMAIL' | 'WEBHOOK' | 'PUSH';
type AlertDeliveryStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

export interface AlertDelivery {
  channel: AlertChannel;
  status: AlertDeliveryStatus;
  error?: string | null;
}

// Screens read `alert.Vehicle.name` directly and the rule form treats severity
// as required; the contract leaves both optional, so these stay hand-written
// until the schema does.
export interface Alert {
  id: string;
  vehicleId: string;
  eventId: string | null;
  type: string;
  severity: Severity;
  title: string;
  message: string;
  status: AlertStatus;
  timestamp: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  /** The acknowledger's name, resolved by the API from `acknowledgedBy`. */
  acknowledgedByName?: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  Vehicle: { id: string; name: string; plateNumber: string | null };
  Action: { id: string; name: string } | null;
  deliveries: AlertDelivery[];
}

export interface AlertsResponse extends CursorResponse<Alert> {
  /** Per-status totals for the whole filter, so the tabs stay honest. */
  counts: Partial<Record<AlertStatus, number>>;
  /** What the filter menus may offer: the values present in this scope, counted. */
  facets?: { severity: Partial<Record<Severity, number>>; type: Record<string, number> };
}

/** The list's filters; the page is `cursor`, which the hook sets. */
export type AlertsQuery = Omit<
  NonNullable<paths['/v1/alerts']['get']['parameters']['query']>,
  'cursor'
>;
type AlertsPageQuery = NonNullable<paths['/v1/alerts']['get']['parameters']['query']>;

export type EventActionTrigger = 'START' | 'END' | 'BOTH';

export interface EventAction {
  id: string;
  eventTypeId: string;
  name: string;
  trigger: EventActionTrigger;
  messageTemplate: string | null;
  severity: Severity | null;
  vehicleIds: string[];
  groupIds: string[];
  geofenceIds: string[];
  notifyInApp: boolean;
  notifyEmail: boolean;
  notifyWebhook: boolean;
  notifyPush: boolean;
  dedupeWindowSec: number;
  isEnabled: boolean;
}

export type EventActionInput = Omit<EventAction, 'id'>;
// NOTE: stays hand-written (not the SDK POST body): the action form reads
// name/vehicleIds/notifyInApp and friends as always-defined, while the
// contract leaves them optional.

export async function getAlerts(query: AlertsPageQuery = {}): Promise<AlertsResponse> {
  const data = await request(sdk.GET('/v1/alerts', { params: { query } }));
  return data as unknown as AlertsResponse;
}

/** Forward only: an alert goes new, then acknowledged, then resolved. */
export async function updateAlertStatus(
  id: string,
  status: 'ACKNOWLEDGED' | 'RESOLVED'
): Promise<Alert> {
  const alert = await request(
    sdk.PATCH('/v1/alerts/{id}', { params: { path: { id } }, body: { status } })
  );
  return alert as unknown as Alert;
}

export async function getEventActions(eventTypeId: string): Promise<{ data: EventAction[] }> {
  const data = await request(sdk.GET('/v1/event-actions', { params: { query: { eventTypeId } } }));
  return data as { data: EventAction[] };
}

export async function createEventAction(data: EventActionInput): Promise<EventAction> {
  const action = await request(sdk.POST('/v1/event-actions', { body: data }));
  return action as EventAction;
}

export async function updateEventAction(
  id: string,
  data: Partial<Omit<EventActionInput, 'eventTypeId'>>
): Promise<EventAction> {
  const action = await request(
    sdk.PATCH('/v1/event-actions/{id}', { params: { path: { id } }, body: data })
  );
  return action as EventAction;
}

export async function deleteEventAction(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/event-actions/{id}', { params: { path: { id } } }));
}
