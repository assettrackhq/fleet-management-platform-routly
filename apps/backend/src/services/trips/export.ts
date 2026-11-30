import type { Prisma, PrismaClient } from '@prisma/client';
import { flattenTrip, TRIP_WHERE } from './tripShape.js';

const TRIP_EXPORT_INCLUDE = {
  tripDetail: true,
  Vehicle: { select: { name: true, plateNumber: true } },
  Driver: { select: { name: true } },
  expenses: true,
} satisfies Prisma.ActivityInclude;

export type ExportTrip = ReturnType<typeof flattenTrip<ExportRow>>;
type ExportRow = Prisma.ActivityGetPayload<{ include: typeof TRIP_EXPORT_INCLUDE }>;

export async function findTripsForExport(
  prisma: PrismaClient,
  where: Prisma.ActivityWhereInput,
  orderBy: Prisma.ActivityOrderByWithRelationInput[]
) {
  const rows = await prisma.activity.findMany({
    where: { AND: [TRIP_WHERE, where] },
    include: TRIP_EXPORT_INCLUDE,
    orderBy,
    take: 10000,
  });
  return rows.map((row) => flattenTrip(row));
}
