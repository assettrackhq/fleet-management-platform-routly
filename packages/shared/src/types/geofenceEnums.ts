// ============================================
// Enums
// ============================================

export const GeofenceType = {
  POLYGON: 'POLYGON',
  CIRCLE: 'CIRCLE',
} as const;
export type GeofenceType = (typeof GeofenceType)[keyof typeof GeofenceType];

export const GeofenceCategory = {
  DEPOT: 'DEPOT',
  WAREHOUSE: 'WAREHOUSE',
  CUSTOMER: 'CUSTOMER',
  WORK_SITE: 'WORK_SITE',
  GAS_STATION: 'GAS_STATION',
  SERVICE_CENTER: 'SERVICE_CENTER',
  REST_AREA: 'REST_AREA',
  NO_GO_ZONE: 'NO_GO_ZONE',
  DANGER_ZONE: 'DANGER_ZONE',
  SCHOOL_ZONE: 'SCHOOL_ZONE',
  TERRITORY: 'TERRITORY',
  CUSTOM: 'CUSTOM',
} as const;
export type GeofenceCategory = (typeof GeofenceCategory)[keyof typeof GeofenceCategory];

export const GeofenceEventType = {
  ENTER: 'ENTER',
  EXIT: 'EXIT',
  DWELL_MIN_ALERT: 'DWELL_MIN_ALERT',
  DWELL_MAX_ALERT: 'DWELL_MAX_ALERT',
  SPEEDING_IN_ZONE: 'SPEEDING_IN_ZONE',
} as const;
export type GeofenceEventType = (typeof GeofenceEventType)[keyof typeof GeofenceEventType];

// Category labels for UI
export const GEOFENCE_CATEGORY_LABELS: Record<GeofenceCategory, string> = {
  DEPOT: 'Depot / Yard',
  WAREHOUSE: 'Warehouse',
  CUSTOMER: 'Customer Site',
  WORK_SITE: 'Work Site',
  GAS_STATION: 'Gas Station',
  SERVICE_CENTER: 'Service Center',
  REST_AREA: 'Rest Area',
  NO_GO_ZONE: 'No-Go Zone',
  DANGER_ZONE: 'Danger Zone',
  SCHOOL_ZONE: 'School Zone',
  TERRITORY: 'Territory',
  CUSTOM: 'Custom',
};
