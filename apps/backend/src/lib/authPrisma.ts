import type { Prisma, PrismaClient } from '@prisma/client';

/** The OAuth provider calls its replay digest `id`; Postgres stores it as a natural key. */
function assertionWhere(
  where: Prisma.OauthClientAssertionWhereInput | undefined
): Prisma.OauthClientAssertionWhereInput | undefined {
  if (!where) return where;
  const { id, AND, OR, NOT, ...rest } = where;
  const nested = (
    value: Prisma.OauthClientAssertionWhereInput | Prisma.OauthClientAssertionWhereInput[]
  ) => (Array.isArray(value) ? value.map((part) => assertionWhere(part)!) : assertionWhere(value)!);
  return {
    ...rest,
    ...(id === undefined ? {} : { assertionKey: id }),
    ...(AND ? { AND: nested(AND) } : {}),
    ...(OR ? { OR: OR.map((part) => assertionWhere(part)!) } : {}),
    ...(NOT ? { NOT: nested(NOT) } : {}),
  };
}

/** Only Better Auth sees this facade; ordinary Prisma callers see the generated UUID id. */
export function authPrisma(prisma: PrismaClient) {
  return prisma.$extends({
    query: {
      oauthClientAssertion: {
        async create({ args, query }) {
          const { id, ...data } = args.data;
          const row = await query({
            ...args,
            data: { ...data, assertionKey: id ?? data.assertionKey },
          });
          return { ...row, id: row.assertionKey };
        },
        async findFirst({ args, query }) {
          const row = await query({ ...args, where: assertionWhere(args.where) });
          return row ? { ...row, id: row.assertionKey } : null;
        },
      },
    },
  });
}
