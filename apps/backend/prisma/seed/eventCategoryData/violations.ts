import type { CategoryDefinition } from '../eventCategoryTypes.js';

export const violationsCategory: CategoryDefinition = {
  slug: 'violations',
  name: 'Violations',
  description: 'Driving rule violations',
  domain: 'ECO_DRIVING',
  eventTypes: [
    {
      slug: 'speeding',
      name: 'Speeding',
      description: 'Exceeds configured speed limit',
      triggerType: 'THRESHOLD',
      // `minDuration` is the speed calculator's, read by ConfigLoader; the
      // trigger itself never runs, the calculator owns speeding.
      triggerConfig: {
        field: 'speed',
        operator: 'gt',
        value: 90,
        unit: 'km/h',
        minDuration: 5,
      },
      outputConfig: {},
      severity: 'HIGH',
    },
    {
      slug: 'harsh_acceleration',
      name: 'Harsh acceleration',
      description: 'Exceeds allowed acceleration',
      triggerType: 'THRESHOLD',
      // The three harsh types are HarshEventCalculator's, which derives them
      // from speed and heading; ConfigLoader hands it each row's `value` as
      // the threshold. The trigger itself never runs (`isCalculatorOwnedSlug`).
      triggerConfig: { field: 'acceleration', operator: 'gt', value: 2.5, unit: 'm/s²' },
      outputConfig: {},
      severity: 'MEDIUM',
    },
    {
      slug: 'harsh_braking',
      name: 'Harsh braking',
      description: 'Exceeds allowed deceleration',
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'deceleration', operator: 'gt', value: 3.0, unit: 'm/s²' },
      outputConfig: {},
      severity: 'MEDIUM',
    },
    {
      slug: 'harsh_cornering',
      name: 'Harsh cornering',
      description: 'Exceeds allowed lateral acceleration',
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'lateral_acceleration', operator: 'gt', value: 2.0, unit: 'm/s²' },
      outputConfig: {},
      severity: 'MEDIUM',
    },
  ],
};
