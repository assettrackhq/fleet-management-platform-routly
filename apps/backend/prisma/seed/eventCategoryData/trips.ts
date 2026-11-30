import type { CategoryDefinition } from '../eventCategoryTypes.js';

export const tripsCategory: CategoryDefinition = {
  slug: 'trips',
  name: 'Trips',
  description: 'Vehicle movement events',
  domain: 'TRIPS',
  eventTypes: [
    {
      slug: 'trip',
      name: 'Trip',
      description: 'Vehicle movement',
      triggerType: 'DURATION',
      triggerConfig: {
        condition: { field: 'movement', operator: 'eq', value: 1 },
        minDuration: 60,
      },
      outputConfig: {},
      severity: 'LOW',
    },
    {
      slug: 'parking',
      name: 'Parking',
      description: 'Stop with ignition off',
      triggerType: 'DURATION',
      triggerConfig: {
        condition: { field: 'ignition', operator: 'eq', value: 0 },
        minDuration: 300,
      },
      outputConfig: {},
      severity: 'LOW',
    },
    {
      slug: 'stop',
      name: 'Stop',
      description: 'Short stop',
      triggerType: 'DURATION',
      triggerConfig: {
        condition: { field: 'speed', operator: 'eq', value: 0 },
        minDuration: 60,
        maxDuration: 300,
      },
      outputConfig: {},
      severity: 'LOW',
    },
  ],
};
