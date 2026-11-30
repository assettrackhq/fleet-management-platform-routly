import type { Prisma, PrismaClient } from '@prisma/client';

/** The two delegates this module reads, so a test can hand in a fake. */
export type DisplayOverrideReader = Pick<PrismaClient, 'eventTypeDisplayOverride'>;

/**
 * One organization's display of a system event type over the global default.
 * Shallow: the override replaces whole keys, and a key the default gained
 * after the override was written still shows through.
 */
export function mergeDisplayConfig(
  base: Prisma.JsonValue | null,
  override: Prisma.JsonValue | null | undefined
): Prisma.JsonValue | null {
  if (override === undefined || override === null) return base;
  const isObject = (value: unknown): value is Prisma.JsonObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isObject(override)) return base;
  return isObject(base) ? { ...base, ...override } : override;
}

/** The organization's display overrides, keyed by event type id. */
export async function loadDisplayOverrides(
  prisma: DisplayOverrideReader,
  organizationId: string
): Promise<Map<string, Prisma.JsonValue>> {
  const rows = await prisma.eventTypeDisplayOverride.findMany({
    where: { organizationId },
    select: { eventTypeId: true, displayConfig: true },
  });
  return new Map(rows.map((row) => [row.eventTypeId, row.displayConfig]));
}

interface DisplayRow {
  id: string;
  isSystem: boolean;
  displayConfig: Prisma.JsonValue | null;
}

/**
 * Event-type rows as one organization sees them. Only system types take an
 * override: a custom type's own row already is the organization's.
 */
export function applyDisplayOverrides<T extends DisplayRow>(
  rows: T[],
  overrides: Map<string, Prisma.JsonValue>
): Array<T & { displayOverridden: boolean }> {
  return rows.map((row) => {
    const override = row.isSystem ? overrides.get(row.id) : undefined;
    return {
      ...row,
      displayConfig: mergeDisplayConfig(row.displayConfig, override),
      displayOverridden: override !== undefined,
    };
  });
}

export async function withOrgDisplay<T extends DisplayRow>(
  prisma: DisplayOverrideReader,
  organizationId: string,
  rows: T[]
): Promise<Array<T & { displayOverridden: boolean }>> {
  if (!rows.some((row) => row.isSystem)) return applyDisplayOverrides(rows, new Map());
  return applyDisplayOverrides(rows, await loadDisplayOverrides(prisma, organizationId));
}
