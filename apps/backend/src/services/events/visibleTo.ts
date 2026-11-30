import type { Prisma } from '@prisma/client';

/**
 * The event types an organization can see: every system type, plus its own
 * custom ones. A custom type of another organization does not exist for it —
 * reads, edits and deletes all answer 404.
 */
export function visibleTo(organizationId: string): Prisma.EventTypeConfigWhereInput {
  return { OR: [{ organizationId: null }, { organizationId }] };
}
