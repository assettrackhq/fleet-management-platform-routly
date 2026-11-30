import type { Prisma } from '@prisma/client';
import type { SensorDefinitions } from '../../../services/sensors/definitions.js';
import { planMappingSensors } from '../../../services/sensors/unit/resolve.js';

/** Stored sensors for an integration fixture's channel mapping and named definitions. */
export function sensorFixtures(
  organizationId: string,
  mapping: unknown,
  definitions: SensorDefinitions = {}
) {
  const drafts = planMappingSensors(mapping, definitions);
  if (!drafts) throw new Error('Fixture mapping cannot be represented by sensor rows');
  return {
    create: drafts.map(({ validator: _validator, ...draft }) => ({
      ...draft,
      organizationId,
      config: draft.config as Prisma.InputJsonValue,
    })),
  };
}
