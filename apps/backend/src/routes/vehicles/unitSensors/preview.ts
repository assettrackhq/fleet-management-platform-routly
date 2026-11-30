import type { CreateSensorInput } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import {
  previewSensor,
  type SensorRow,
  storedAsRaw,
} from '../../../services/sensors/unit/index.js';
import { currentSensorRows } from '../../../services/vehicles/unitSensors/read.js';
import { assertReadable } from '../../../services/vehicles/unitSensors/validate.js';

const RECENT = 10;
const WEEK_MS = 7 * 86_400_000;

/**
 * `validate-sensors` for one unit sensor (#110): the same checks a save
 * makes, answered as messages rather than a 400, and what the sensor reads
 * from a pasted message or the unit's last ones.
 */
export async function checkUnitSensor(
  fastify: FastifyInstance,
  vehicle: {
    id: string;
    organizationId: string;
    ident: string | null;
    ownSensors: boolean;
    device: { deviceType: { protocol: string | null } | null } | null;
  },
  sensor: CreateSensorInput,
  options: { sensorId?: string; message?: Record<string, unknown> }
) {
  const errors: string[] = [];
  const warnings: string[] = [];
  try {
    assertReadable(sensor.type, sensor);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  // The unit's own sensors, or the shared mapping's for a unit nobody edited.
  const others = await currentSensorRows(fastify, vehicle);
  if (sensor.validatorId && !others.some((row) => row.id === sensor.validatorId)) {
    errors.push('The validator must be another sensor of this unit');
  }
  const editing = options.sensorId ? others.find((row) => row.id === options.sensorId) : undefined;

  const draft: SensorRow = {
    id: options.sensorId ?? 'draft',
    type: sensor.type,
    name: sensor.name,
    // A new sensor of a type the unit has is not its channel; an edit keeps its place.
    index: editing?.index ?? (others.some((row) => row.type === sensor.type) ? 2 : 1),
    parameter: sensor.parameter,
    unit: sensor.unit ?? null,
    calculationTable: sensor.calculationTable ?? [],
    lowerBound: sensor.lowerBound ?? null,
    upperBound: sensor.upperBound ?? null,
    minValue: sensor.minValue ?? null,
    maxValue: sensor.maxValue ?? null,
    validatorId: sensor.validatorId ?? null,
    config: sensor.config ?? {},
  };

  let messages: Record<string, unknown>[] = [];
  if (options.message) {
    messages = [options.message];
  } else if (vehicle.ident) {
    const stored = await fastify.telemetry.getMessagesByIdent(
      vehicle.ident,
      new Date(Date.now() - WEEK_MS),
      new Date(),
      { limit: RECENT }
    );
    messages = stored.map(storedAsRaw);
    if (messages.length === 0) warnings.push('This unit has no stored messages to read from yet');
  } else {
    warnings.push('This unit has no tracker, so there are no messages to read from');
  }

  const readings =
    errors.length === 0 ? previewSensor(others, draft, messages, !options.message) : [];
  return { valid: errors.length === 0, errors, warnings, readings };
}
