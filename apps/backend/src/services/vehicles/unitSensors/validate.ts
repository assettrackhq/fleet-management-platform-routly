import { Prisma, type PrismaClient } from '@prisma/client';
import {
  type CreateSensorInput,
  SENSOR_TYPES,
  type SensorType,
  type UpdateSensorInput,
} from '@routly/shared';
import { badRequest, conflict } from '../../../utils/httpErrors.js';
import { compile } from '../../expressions/index.js';

/**
 * What a sensor write must satisfy beyond its schema: things that depend on
 * the unit's other sensors or would otherwise save fine and read nothing.
 */

type Db = Prisma.TransactionClient | PrismaClient;

/** The validator is another sensor of the same unit. */
export async function assertValidator(
  db: Db,
  vehicleId: string,
  validatorId: string | null | undefined,
  selfId?: string
) {
  if (!validatorId) return;
  if (validatorId === selfId) badRequest('A sensor cannot validate itself');
  const found = await db.sensor.findFirst({ where: { id: validatorId, vehicleId } });
  if (!found) badRequest('The validator must be another sensor of this unit');
}

/**
 * A formula has to parse; a calculation table has to interpolate. The
 * normalizer reads an unusable fuel table as no reading at all, silently, so
 * it is refused here instead.
 */
export function assertReadable(
  type: SensorType,
  body: Pick<CreateSensorInput, 'parameter' | 'calculationTable' | 'config'> | UpdateSensorInput
) {
  if (body.config?.mode === 'virtual' && body.parameter !== undefined) {
    try {
      compile(body.parameter, 'selector');
    } catch (error) {
      badRequest(`Formula: ${error instanceof Error ? error.message : 'does not parse'}`);
    }
  }

  const table = body.calculationTable;
  if (table && table.length > 0) {
    if (table.length < 2 || new Set(table.map((p) => p.x)).size < 2) {
      badRequest('A calculation table needs at least two points with different x');
    }
    if (type === 'fuel_level' && table.some((p) => p.y < 0)) {
      badRequest('A fuel level table cannot map to fewer than 0 litres');
    }
  }
}

/** The next free index of a type on a unit; 409 for a second of a single type. */
export async function nextIndex(db: Db, vehicleId: string, type: SensorType): Promise<number> {
  const last = await db.sensor.findFirst({
    where: { vehicleId, type },
    orderBy: { index: 'desc' },
    select: { index: true },
  });
  if (!last) return 1;
  if (!SENSOR_TYPES[type].multiple) conflict(`This unit already has a ${type} sensor`);
  return last.index + 1;
}

/** A second sensor with the same name is the conflict a save can hit. */
export function rethrowDuplicateName(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    conflict('This unit already has a sensor with that name');
  }
  throw error;
}
