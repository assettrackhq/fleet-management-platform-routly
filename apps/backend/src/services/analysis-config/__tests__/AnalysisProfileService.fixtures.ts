/**
 * A stub rather than a mock library: the service asks three questions and the
 * interesting behaviour is what it does with the answers, not how it phrases
 * them.
 */
export const asked = { count: 0 };

export function stubPrisma(opts: {
  vehicles: Array<{ id: string; organizationId: string; groupId: string | null }>;
  groups?: Array<{ id: string; parentId: string | null }>;
  profiles?: Array<Record<string, unknown>>;
}) {
  return {
    vehicle: { findMany: async () => opts.vehicles },
    group: { findMany: async () => opts.groups ?? [] },
    analysisProfile: {
      // The system layer is asked for on its own; everything else is one
      // organisation's, whose group and vehicle rows carry no organisation id.
      findMany: async (args: { where: { scope: unknown } }) => {
        asked.count += 1;
        const system = args.where.scope === 'SYSTEM';
        return (opts.profiles ?? [])
          .map((p) => ({ kind: 'TRIP', version: 1, isActive: true, ...p }) as { scope?: string })
          .filter((p) => (p.scope === 'SYSTEM') === system);
      },
    },
  } as any;
}
