import type { Prisma } from '@prisma/client';

export interface AlertListQuery {
  status?: 'NEW' | 'ACKNOWLEDGED' | 'RESOLVED';
  state?: 'open' | 'resolved';
  vehicleId?: string[];
  severity?: Array<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>;
  type?: string[];
  q?: string;
  from?: Date;
  to?: Date;
}

/**
 * The list's filters as a Prisma clause, in two layers.
 *
 * `scope` is what decides which alerts exist for this screen at all — the
 * organisation, the vehicles this person may see, open or resolved, the date
 * window. `refine` is what someone narrows the list with. The filter menus are
 * counted on `scope` alone, so picking "Critical" does not make every other
 * severity vanish from the menu it was picked from.
 */
export function alertScope(
  organizationId: string,
  query: AlertListQuery,
  accessibleIds: string[] | null
): Prisma.AlertWhereInput {
  const where: Prisma.AlertWhereInput = { organizationId };
  if (query.status) where.status = query.status;
  else if (query.state === 'open') where.status = { in: ['NEW', 'ACKNOWLEDGED'] };
  else if (query.state === 'resolved') where.status = 'RESOLVED';

  if (query.from || query.to) {
    where.timestamp = {
      ...(query.from && { gte: query.from }),
      ...(query.to && { lte: query.to }),
    };
  }
  // A grant-restricted user sees alerts for their vehicles only.
  if (accessibleIds !== null) where.vehicleId = { in: accessibleIds };
  return where;
}

export function alertRefine(query: AlertListQuery): Prisma.AlertWhereInput[] {
  const clauses: Prisma.AlertWhereInput[] = [];
  if (query.severity?.length) clauses.push({ severity: { in: query.severity } });
  if (query.type?.length) clauses.push({ type: { in: query.type } });
  // AND-ed with the scope, so an id outside a grant matches nothing rather
  // than widening the list.
  if (query.vehicleId?.length) clauses.push({ vehicleId: { in: query.vehicleId } });
  if (query.q) {
    const contains = { contains: query.q, mode: 'insensitive' as const };
    clauses.push({
      OR: [
        { title: contains },
        { message: contains },
        { Vehicle: { name: contains } },
        { Vehicle: { plateNumber: contains } },
      ],
    });
  }
  return clauses;
}
