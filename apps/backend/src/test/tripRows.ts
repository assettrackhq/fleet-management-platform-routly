import type { Prisma } from '@prisma/client';
import { createTrip, type TripPatch, updateTrip } from '../services/trip-detection/tripActivity.js';
import { flattenTrip } from '../services/trips/tripShape.js';
import {
  type ActivityRow,
  type Db,
  type Find,
  facts,
  INCLUDE,
  type Json,
  orderBy,
  pick,
  where,
} from './tripRowsQuery.js';

/**
 * Trips for the tests, in the trip's own names.
 *
 * A trip is an `activity` plus a `trip_detail` (#488), but a test that makes
 * one cares about when it started and who drove it, not about which table holds
 * which. This speaks the old row's vocabulary over the real store, so a test
 * reads the same as it did when trips had a table of their own.
 */
export function tripRows(db: Db) {
  const read = async (args: Find = {}) =>
    (
      await db.activity.findMany({
        where: where(args.where),
        orderBy: orderBy(args.orderBy),
        take: args.take,
        include: INCLUDE,
      })
    )
      .map(flattenTrip)
      .map(
        (row) =>
          pick(row as Json, args.select) as unknown as ReturnType<typeof flattenTrip<ActivityRow>>
      );

  return {
    async create({ data }: { data: Json }) {
      const id = await createTrip(db as Prisma.TransactionClient, facts(data));
      return { id, ...data } as { id: string } & Json;
    },
    async createMany({ data }: { data: Json[] }) {
      for (const row of data) await createTrip(db as Prisma.TransactionClient, facts(row));
      return { count: data.length };
    },
    async createManyAndReturn({ data }: { data: Json[]; select?: unknown }) {
      const out = [];
      for (const row of data) {
        out.push({ id: await createTrip(db as Prisma.TransactionClient, facts(row)), ...row });
      }
      return out;
    },
    findMany: read,
    async findFirst(args: Find = {}) {
      return (await read({ ...args, take: 1 }))[0] ?? null;
    },
    async findFirstOrThrow(args: Find = {}) {
      const row = (await read({ ...args, take: 1 }))[0];
      if (!row) throw new Error('No trip found');
      return row;
    },
    async findUnique(args: Find & { where: Json }) {
      return (await read({ where: args.where, take: 1 }))[0] ?? null;
    },
    async findUniqueOrThrow(args: Find & { where: Json }) {
      const row = (await read({ where: args.where, take: 1 }))[0];
      if (!row) throw new Error('No trip found');
      return row;
    },
    async update({
      where: by,
      data,
    }: {
      where: Json;
      data: Json;
      include?: unknown;
      select?: unknown;
    }) {
      const row = await this.findUniqueOrThrow({ where: by });
      await updateTrip(db as Prisma.TransactionClient, row.id, data as TripPatch);
      return this.findUniqueOrThrow({ where: { id: row.id } });
    },
    async updateMany({ where: by, data }: { where?: Json; data: Json }) {
      const rows = await read({ where: by });
      for (const row of rows)
        await updateTrip(db as Prisma.TransactionClient, row.id, data as TripPatch);
      return { count: rows.length };
    },
    async delete({ where: by }: { where: Json }) {
      const row = await this.findUniqueOrThrow({ where: by });
      await db.activity.delete({ where: { id: row.id } });
      return row;
    },
    async deleteMany(args: { where?: Json } = {}) {
      return db.activity.deleteMany({ where: where(args.where) });
    },
  };
}
