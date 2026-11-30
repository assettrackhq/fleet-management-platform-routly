import type { ActionWithType, MatchableEvent } from '../matching.js';

/**
 * A rule that matches too much fills the panel with noise nobody reads; one
 * that matches too little is an alert that silently never fires. Both failures
 * look like working software from the outside, which is why they are pinned
 * here rather than left to the integration path.
 */

export function rule(overrides: Partial<ActionWithType> = {}): ActionWithType {
  return {
    id: 'rule-1',
    organizationId: 'org-1',
    name: 'Speeding',
    eventTypeId: 'type-1',
    EventType: { slug: 'speeding' },
    trigger: 'END',
    messageTemplate: null,
    severity: null,
    vehicleIds: [],
    groupIds: [],
    geofenceIds: [],
    notifyInApp: true,
    notifyEmail: false,
    notifyWebhook: false,
    notifyPush: false,
    dedupeWindowSec: 300,
    isEnabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function event(overrides: Partial<MatchableEvent> = {}): MatchableEvent {
  return {
    id: 'evt-1',
    vehicleId: 'v1',
    type: 'SPEEDING_END',
    timestamp: new Date('2026-08-26T10:00:00Z'),
    lat: 59.33,
    lon: 18.06,
    data: {},
    ...overrides,
  };
}

export const DEPOT = {
  id: 'gf-1',
  type: 'CIRCLE' as const,
  geometry: null,
  centerLat: 59.33,
  centerLon: 18.06,
  radius: 300,
};

export const ANYWHERE = { groupId: null, geofences: [] };
