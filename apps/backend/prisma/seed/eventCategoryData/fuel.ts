import type { CategoryDefinition } from '../eventCategoryTypes.js';

export const fuelCategory: CategoryDefinition = {
  slug: 'fuel',
  name: 'Fuel',
  description: 'Fuel-related events',
  domain: 'FUEL',
  eventTypes: [
    {
      slug: 'fuel_fill',
      name: 'Refuel',
      description: 'Fuel refill detected',
      triggerType: 'SENSOR_LEAP',
      // Fills and drains are FuelCalculator's, on the unit's fuel module, and
      // nothing reads this config: the trigger never runs (`isCalculatorOwnedSlug`).
      triggerConfig: {
        sensor: 'fuel_level',
        direction: 'increase',
        minChange: 10,
        maxInterval: 300,
      },
      outputConfig: {},
      severity: 'LOW',
    },
    {
      slug: 'fuel_drain',
      name: 'Fuel drain',
      description: 'Fuel drain detected',
      triggerType: 'SENSOR_LEAP',
      triggerConfig: {
        sensor: 'fuel_level',
        direction: 'decrease',
        minChange: 10,
        maxInterval: 300,
      },
      outputConfig: {},
      severity: 'LOW',
    },
    {
      slug: 'low_fuel',
      name: 'Low fuel level',
      description: 'Fuel level below threshold',
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'fuel_level', operator: 'lt', value: 15, unit: '%' },
      outputConfig: {},
      severity: 'LOW',
    },
  ],
};
