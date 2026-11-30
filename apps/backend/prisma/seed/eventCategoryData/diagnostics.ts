import type { CategoryDefinition } from '../eventCategoryTypes.js';

export const diagnosticsCategory: CategoryDefinition = {
  slug: 'diagnostics',
  name: 'Diagnostics',
  description: 'Fault codes reported by the vehicle',
  domain: 'MAINTENANCE',
  eventTypes: [
    {
      slug: 'diagnostic_code',
      name: 'Diagnostic code',
      description: 'The vehicle reported an OBD-II or J1939 fault code',
      // Written by the diagnostics service, one event per code from the moment
      // it appears until it clears (`isCalculatorOwnedSlug`); the trigger never runs.
      triggerType: 'EXPRESSION',
      triggerConfig: { expression: 'false', variables: {} },
      outputConfig: {},
      severity: 'MEDIUM',
    },
  ],
};
