import type { Prisma } from '@prisma/client';
import type {
  CreateSensorInput,
  SensorTemplateEntry,
  SensorType,
  UpdateSensorInput,
} from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { badRequest, conflict, notFound } from '../../../utils/httpErrors.js';
import { materializeUnitSensors } from '../../sensors/unit/index.js';
import { storedSensorId } from './read.js';
import { assertReadable, assertValidator, nextIndex, rethrowDuplicateName } from './validate.js';
import type { SensorVehicle } from './vehicle.js';

const json = (value: unknown) => value as Prisma.InputJsonValue;

/**
 * Before the first write, the unit's shared mapping becomes its list — or the
 * write would switch it from the whole mapping to the one sensor written.
 * Call inside the write's transaction, before anything that can refuse it:
 * a refused write then leaves the unit on the mapping (#193).
 */
async function ensureWritable(
  fastify: FastifyInstance,
  tx: Prisma.TransactionClient,
  vehicle: SensorVehicle
) {
  const outcome = await materializeUnitSensors(fastify, tx, vehicle);
  if (outcome === 'refused') {
    conflict(
      "This unit's sensor mapping cannot be turned into a sensor list without changing a reading; it keeps its mapping until that is corrected"
    );
  }
}

/** Mark every saved list as owned, including an intentionally empty list. */
async function markOwnSensors(tx: Prisma.TransactionClient, vehicleId: string) {
  await tx.vehicle.update({ where: { id: vehicleId }, data: { ownSensors: true } });
}

export function createUnitSensor(
  fastify: FastifyInstance,
  vehicle: SensorVehicle,
  parsed: CreateSensorInput
) {
  const id = vehicle.id;
  // One transaction from the unit's own rows to the write: whatever refuses
  // it rolls them back, and the unit stays on the mapping (#193).
  return fastify.prisma
    .$transaction(async (tx) => {
      await ensureWritable(fastify, tx, vehicle);
      const body = {
        ...parsed,
        validatorId: parsed.validatorId && (await storedSensorId(tx, id, parsed.validatorId)),
      };
      await assertValidator(tx, id, body.validatorId);
      const sensor = await tx.sensor.create({
        data: {
          ...body,
          organizationId: vehicle.organizationId,
          vehicleId: id,
          index: await nextIndex(tx, id, body.type),
          calculationTable: json(body.calculationTable ?? []),
          config: json(body.config ?? {}),
        },
      });
      await markOwnSensors(tx, id);
      return { sensor, body };
    })
    .catch(rethrowDuplicateName);
}

export function updateUnitSensor(
  fastify: FastifyInstance,
  vehicle: SensorVehicle,
  requestedSensorId: string,
  parsed: UpdateSensorInput
) {
  const id = vehicle.id;
  // Validated inside the transaction that gives the unit its own rows, so a
  // refused edit rolls them back and the unit stays on the mapping (#193).
  return fastify.prisma
    .$transaction(async (tx) => {
      await ensureWritable(fastify, tx, vehicle);
      const sensorId = await storedSensorId(tx, id, requestedSensorId);
      const body = {
        ...parsed,
        ...(parsed.validatorId
          ? { validatorId: await storedSensorId(tx, id, parsed.validatorId) }
          : {}),
      };
      const existing = await tx.sensor.findFirst({ where: { id: sensorId, vehicleId: id } });
      if (!existing) notFound('Sensor not found');
      assertReadable(existing.type as SensorType, {
        ...body,
        parameter: body.parameter ?? existing.parameter,
        config: body.config ?? (existing.config as unknown as UpdateSensorInput['config']),
      });
      await assertValidator(tx, id, body.validatorId, sensorId);

      const { calculationTable, config, ...columns } = body;
      const sensor = await tx.sensor.update({
        where: { id: sensorId },
        data: {
          ...columns,
          ...(calculationTable ? { calculationTable: json(calculationTable) } : {}),
          ...(config ? { config: json(config) } : {}),
        },
      });
      await markOwnSensors(tx, id);
      return { sensor, existing, body };
    })
    .catch(rethrowDuplicateName);
}

export function deleteUnitSensor(
  fastify: FastifyInstance,
  vehicle: SensorVehicle,
  requestedSensorId: string
) {
  const id = vehicle.id;
  // A sensor that is not there rolls the unit's new rows back with the 404 (#193).
  return fastify.prisma.$transaction(async (tx) => {
    await ensureWritable(fastify, tx, vehicle);
    const sensorId = await storedSensorId(tx, id, requestedSensorId);
    const existing = await tx.sensor.findFirst({ where: { id: sensorId, vehicleId: id } });
    if (!existing) notFound('Sensor not found');
    await tx.sensor.delete({ where: { id: sensorId } });
    await markOwnSensors(tx, id);
    return existing;
  });
}

export function applySensorTemplate(
  fastify: FastifyInstance,
  vehicle: SensorVehicle,
  entries: SensorTemplateEntry[],
  replace: boolean
) {
  const id = vehicle.id;
  return fastify.prisma
    .$transaction(async (tx) => {
      // Beside the unit's sensors, the mapping's become its own first — in
      // this transaction, so a refused template leaves it on the mapping.
      if (replace) await tx.sensor.deleteMany({ where: { vehicleId: id } });
      else await ensureWritable(fastify, tx, vehicle);
      const ids = new Map<string, string>();
      for (const { validator: _validator, ...entry } of entries) {
        const created = await tx.sensor.create({
          data: {
            ...entry,
            organizationId: vehicle.organizationId,
            vehicleId: id,
            index: await nextIndex(tx, id, entry.type),
            calculationTable: json(entry.calculationTable ?? []),
            config: json(entry.config ?? {}),
          },
        });
        ids.set(created.name, created.id);
      }
      for (const entry of entries) {
        if (!entry.validator) continue;
        const validatorId =
          ids.get(entry.validator) ??
          (await tx.sensor.findFirst({ where: { vehicleId: id, name: entry.validator } }))?.id;
        if (!validatorId) badRequest(`Validator ${entry.validator} is not a sensor of this unit`);
        await tx.sensor.update({ where: { id: ids.get(entry.name) }, data: { validatorId } });
      }
      await markOwnSensors(tx, id);
      return tx.sensor.findMany({
        where: { vehicleId: id },
        orderBy: [{ type: 'asc' }, { index: 'asc' }],
      });
    })
    .catch(rethrowDuplicateName);
}
