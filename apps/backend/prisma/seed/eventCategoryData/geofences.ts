import type { CategoryDefinition } from '../eventCategoryTypes.js';

export const geofencesCategory: CategoryDefinition = {
  slug: 'geofences',
  name: 'Geofences',
  description: 'Geofence entry/exit events',
  domain: 'GEOFENCES',
  eventTypes: [
    {
      slug: 'geofence_enter',
      name: 'Geofence entry',
      description: 'Vehicle entered geofence',
      triggerType: 'GEOFENCE',
      // Written by the geofence calculator for every zone with entry alerts
      // on, so the type watches no zone of its own (`isCalculatorOwnedSlug`).
      triggerConfig: {},
      outputConfig: {},
      severity: 'LOW',
    },
    {
      slug: 'geofence_exit',
      name: 'Geofence exit',
      description: 'Vehicle exited geofence',
      triggerType: 'GEOFENCE',
      triggerConfig: {},
      outputConfig: {},
      severity: 'LOW',
    },
  ],
};
