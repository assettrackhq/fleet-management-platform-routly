import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  vehiclesWithIdent,
  vehiclesWithoutDevice,
  vehiclesWithoutIdent,
} from '../../scripts/lib/queries.js';

/**
 * The check the type checker cannot make.
 *
 * `cleanup-vehicles.ts` filtered on `flespiDeviceId` for months after the field
 * became `providerDeviceId`. `tsc --noEmit` stayed green — a stray key inside a
 * Prisma `where` goes through generic inference without being examined, which a
 * probe confirmed: the same object with a wrong *type* is caught, with a wrong
 * *name* is not. Prisma only complains at runtime, on a production database,
 * and the scripts had no tests to run it anywhere else.
 *
 * So the filters are held against the generated datamodel here, where a rename
 * fails in CI instead of on a server.
 */

interface DatamodelField {
  name: string;
  kind: string;
  type: string;
}

function modelFields(model: string): readonly DatamodelField[] {
  const found = Prisma.dmmf.datamodel.models.find((candidate) => candidate.name === model);
  if (!found) throw new Error(`No model named "${model}" in the datamodel.`);
  return found.fields;
}

/** Keys of a `where` that the model does not have, nested relations included. */
function unknownKeys(model: string, where: Record<string, unknown>): string[] {
  const fields = modelFields(model);
  const unknown: string[] = [];

  for (const [key, value] of Object.entries(where)) {
    if (['OR', 'AND', 'NOT'].includes(key)) {
      const clauses = Array.isArray(value) ? value : [value];
      for (const clause of clauses)
        unknown.push(...unknownKeys(model, clause as Record<string, unknown>));
      continue;
    }
    // The relation operators name no field: what is inside them is the related model's filter.
    if (['is', 'isNot', 'some', 'none', 'every'].includes(key)) {
      if (value) unknown.push(...unknownKeys(model, value as Record<string, unknown>));
      continue;
    }
    const field = fields.find((candidate) => candidate.name === key);
    if (!field) {
      unknown.push(`${model}.${key}`);
      continue;
    }
    // A relation filter carries another model's keys — `Vehicle: { organizationId }`.
    if (field.kind === 'object' && value !== null && typeof value === 'object') {
      unknown.push(...unknownKeys(field.type, value as Record<string, unknown>));
    }
  }

  return unknown;
}

const ORG = 'org_test';

describe('the filters the operational scripts run', () => {
  it.each([
    ['vehiclesWithoutDevice', 'Vehicle', vehiclesWithoutDevice(ORG)],
    ['vehiclesWithIdent', 'Vehicle', vehiclesWithIdent(ORG)],
    ['vehiclesWithoutIdent', 'Vehicle', vehiclesWithoutIdent(ORG)],
  ])('%s names only fields %s has', (_label, model, where) => {
    expect(unknownKeys(model, where as Record<string, unknown>)).toEqual([]);
  });

  it('catches the rename that started this — the detector is not vacuous', () => {
    expect(unknownKeys('Vehicle', { organizationId: ORG, flespiDeviceId: null })).toEqual([
      'Vehicle.flespiDeviceId',
    ]);
  });

  it('catches a bad key inside a relation filter', () => {
    expect(unknownKeys('Event', { type: 'TRIP_END', Vehicle: { orgId: ORG } })).toEqual([
      'Vehicle.orgId',
    ]);
  });
});

describe('every script filter is scoped to one tenant', () => {
  it.each([
    ['vehiclesWithoutDevice', vehiclesWithoutDevice(ORG)],
    ['vehiclesWithIdent', vehiclesWithIdent(ORG)],
    ['vehiclesWithoutIdent', vehiclesWithoutIdent(ORG)],
  ])('%s carries an organizationId', (_label, where) => {
    expect(where).toHaveProperty('organizationId', ORG);
  });
});
