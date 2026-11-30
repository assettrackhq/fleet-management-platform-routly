import { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { type KeysetSort, keysetSortOrderBy, keysetSortPage, keysetSortWhere } from '../keyset.js';
import { recomputePlanOrigin, recomputePlanOrigins } from './origin.js';

type OrderBy = Prisma.MaintenanceRecordFindManyArgs['orderBy'];

/** What every record route answers with: the vehicle, positions, file list. */
const RECORD_INCLUDE = {
  Vehicle: { select: { id: true, name: true, plateNumber: true } },
  items: { orderBy: { position: 'asc' as const } },
  attachments: {
    select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
  },
};

const VEHICLE_LABEL = { select: { id: true, name: true, plateNumber: true } };

/** The sort's value on a listed row, for the cursor; a decimal goes out as a number. */
function valueOf(sort: KeysetSort, row: { id: string }) {
  const value = (row as Record<string, unknown>)[sort.column];
  if (value === null || value === undefined) {
    throw new Error(`maintenance record ${row.id} has no ${sort.column}`);
  }
  return (value instanceof Prisma.Decimal ? value.toNumber() : value) as Date | number | string;
}

/**
 * One page of the journal in `sort`'s order, as a keyset read on
 * `(column, id)` (`services/keyset.ts`): page 50 costs what page 1 does and
 * nothing counts the list. `extra` narrows the sort's own column (see
 * `recordSortPresent`).
 */
export async function listRecordPage(
  fastify: FastifyInstance,
  where: Prisma.MaintenanceRecordWhereInput,
  sort: KeysetSort,
  page: { limit: number; cursor?: string; extra?: Prisma.MaintenanceRecordWhereInput }
) {
  const { limit, cursor, extra } = page;
  const rows = await fastify.prisma.maintenanceRecord.findMany({
    where: { AND: [where, ...(extra ? [extra] : []), keysetSortWhere(cursor, sort)] },
    include: RECORD_INCLUDE,
    orderBy: keysetSortOrderBy(sort) as OrderBy,
    take: limit + 1,
  });
  return keysetSortPage(rows, limit, sort, (row) => valueOf(sort, row));
}

export function getRecord(fastify: FastifyInstance, id: string) {
  return fastify.prisma.maintenanceRecord.findUnique({ where: { id }, include: RECORD_INCLUDE });
}

export function latestRecords(
  fastify: FastifyInstance,
  where: Prisma.MaintenanceRecordWhereInput,
  take: number
) {
  return fastify.prisma.maintenanceRecord.findMany({
    where,
    include: RECORD_INCLUDE,
    orderBy: { performedAt: 'desc' },
    take,
  });
}

export function countRecords(fastify: FastifyInstance, where: Prisma.MaintenanceRecordWhereInput) {
  return fastify.prisma.maintenanceRecord.count({ where });
}

export function recordsForExport(
  fastify: FastifyInstance,
  where: Prisma.MaintenanceRecordWhereInput,
  orderBy: OrderBy,
  take: number
) {
  return fastify.prisma.maintenanceRecord.findMany({
    where,
    include: { Vehicle: VEHICLE_LABEL },
    orderBy,
    take,
  });
}

export function recordsForCosts(
  fastify: FastifyInstance,
  where: Prisma.MaintenanceRecordWhereInput
) {
  return fastify.prisma.maintenanceRecord.findMany({
    where,
    select: {
      vehicleId: true,
      currency: true,
      cost: true,
      items: { select: { kind: true, quantity: true, unitPrice: true } },
      Vehicle: VEHICLE_LABEL,
    },
  });
}

/** Who wrote the rows, by user id. */
export async function authorNames(fastify: FastifyInstance, userIds: string[]) {
  const authors = await fastify.prisma.user.findMany({
    where: { id: { in: [...new Set(userIds)] } },
    select: { id: true, name: true },
  });
  return new Map(authors.map((user) => [user.id, user.name] as const));
}

export async function hasItems(fastify: FastifyInstance, recordId: string): Promise<boolean> {
  return (await fastify.prisma.maintenanceRecordItem.count({ where: { recordId } })) > 0;
}

export function createRecord(
  fastify: FastifyInstance,
  data: Prisma.MaintenanceRecordUncheckedCreateInput
) {
  return fastify.prisma.$transaction(async (tx) => {
    const created = await tx.maintenanceRecord.create({ data, include: RECORD_INCLUDE });
    if (created.planId) await recomputePlanOrigin(tx, created.planId);
    return created;
  });
}

/** Replaces the positions when asked to, and recomputes both plans the row touches. */
export function updateRecord(
  fastify: FastifyInstance,
  id: string,
  previousPlanId: string | null,
  data: Prisma.MaintenanceRecordUncheckedUpdateInput,
  replaceItems: boolean
) {
  return fastify.prisma.$transaction(async (tx) => {
    if (replaceItems) await tx.maintenanceRecordItem.deleteMany({ where: { recordId: id } });
    const row = await tx.maintenanceRecord.update({ where: { id }, data, include: RECORD_INCLUDE });
    // Relinking moves two origins; editing in place moves one.
    await recomputePlanOrigins(tx, [previousPlanId, row.planId]);
    return row;
  });
}

export function recordsInOrganization(
  fastify: FastifyInstance,
  organizationId: string,
  ids: string[]
) {
  return fastify.prisma.maintenanceRecord.findMany({
    where: { id: { in: ids }, organizationId },
    select: { id: true, vehicleId: true, planId: true, createdById: true },
  });
}

/**
 * Deletes rows and their positions and recomputes the plans they belonged to.
 * Returns the storage keys of the files the cascade left behind, for the
 * caller to remove once the commit is done.
 */
export async function deleteRecordRows(
  fastify: FastifyInstance,
  ids: string[],
  planIds: Array<string | null>
): Promise<string[]> {
  const files = await fastify.prisma.maintenanceAttachment.findMany({
    where: { recordId: { in: ids } },
    select: { storageKey: true },
  });
  await fastify.prisma.$transaction(async (tx) => {
    await tx.maintenanceRecordItem.deleteMany({ where: { recordId: { in: ids } } });
    await tx.maintenanceRecord.deleteMany({ where: { id: { in: ids } } });
    await recomputePlanOrigins(tx, planIds);
  });
  return files.map((file) => file.storageKey);
}
