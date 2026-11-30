/**
 * Plans the hot queries against the perf seed and prints one row each:
 * the slowest statement the query ran, with its time, rows, top plan node and
 * buffer reads. A change to a hot query shows this table before and after.
 *
 *   pnpm --filter @routly/backend db:explain [--plans <query name>]
 *
 * `--plans` prints the statements of the named query with their full plans.
 *
 * Needs `db:perf-seed` first. Reads only: `EXPLAIN ANALYZE` runs each SELECT.
 */

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { HOT_QUERIES, type HotContext } from './lib/hotQueries.js';
import { PERF } from './lib/perfShape.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set — there is no database to plan.');

const plansFor = process.argv.includes('--plans')
  ? process.argv[process.argv.indexOf('--plans') + 1]
  : undefined;

interface Statement {
  query: string;
  params: unknown[];
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString, options: '-c TimeZone=UTC' }),
  log: [{ emit: 'event', level: 'query' }],
});

let captured: Statement[] = [];
prisma.$on('query', (event) => {
  if (/^\s*(SELECT|WITH)/i.test(event.query)) {
    captured.push({ query: event.query, params: JSON.parse(event.params) as unknown[] });
  }
});

interface PlanNode {
  Plans?: PlanNode[];
  'Actual Total Time': number;
  'Actual Loops': number;
  'Node Type': string;
  'Relation Name'?: string;
  'Index Name'?: string;
  'Actual Rows': number;
  'Shared Hit Blocks': number;
  'Shared Read Blocks': number;
}

/** The scan that spent the most time, which is the node worth reading first. */
function costliestScan(node: PlanNode): PlanNode {
  const scans = (n: PlanNode): PlanNode[] => [
    ...(/Scan$/.test(n['Node Type']) ? [n] : []),
    ...(n.Plans ?? []).flatMap(scans),
  ];
  const cost = (n: PlanNode) => n['Actual Total Time'] * n['Actual Loops'];
  return scans(node).sort((a, b) => cost(b) - cost(a))[0] ?? node;
}

async function plan({ query, params }: Statement) {
  const rows = await prisma.$queryRawUnsafe<
    Array<{ 'QUERY PLAN': Array<{ Plan: PlanNode; 'Execution Time': number }> }>
  >(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`, ...params);
  const [{ Plan, 'Execution Time': ms }] = rows[0]['QUERY PLAN'];
  const top = costliestScan(Plan);
  const target = top['Index Name'] ?? top['Relation Name'];
  return {
    ms,
    rows: Plan['Actual Rows'],
    node: target ? `${top['Node Type']} on ${target}` : top['Node Type'],
    hit: Plan['Shared Hit Blocks'],
    read: Plan['Shared Read Blocks'],
  };
}

async function printPlans(statements: Statement[]) {
  for (const { query, params } of statements) {
    const rows = await prisma.$queryRawUnsafe<Array<{ 'QUERY PLAN': string }>>(
      `EXPLAIN (ANALYZE, BUFFERS) ${query}`,
      ...params
    );
    process.stdout.write(`\n${query}\n${rows.map((r) => r['QUERY PLAN']).join('\n')}\n`);
  }
}

try {
  const org = await prisma.organization.findFirst({
    where: { slug: { startsWith: `${PERF.prefix}-` } },
    orderBy: { slug: 'asc' },
  });
  const user = org && (await prisma.user.findFirst({ where: { organizationId: org.id } }));
  const vehicle = org && (await prisma.vehicle.findFirst({ where: { organizationId: org.id } }));
  const subscription =
    org && (await prisma.webhookSubscription.findFirst({ where: { organizationId: org.id } }));
  if (!org || !user || !vehicle || !subscription)
    throw new Error('No perf data. Run db:perf-seed first.');

  const to = new Date();
  const ctx: HotContext = {
    organizationId: org.id,
    userId: user.id,
    vehicleId: vehicle.id,
    subscriptionId: subscription.id,
    from: new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000),
    to,
  };

  const table: Array<Record<string, string | number>> = [];
  for (const hot of HOT_QUERIES) {
    await hot.run(prisma, ctx); // warm the cache and the connection
    captured = [];
    await hot.run(prisma, ctx);
    const plans = [];
    for (const statement of captured) plans.push(await plan(statement));
    if (hot.name === plansFor) await printPlans(captured);
    const slowest = plans.sort((a, b) => b.ms - a.ms)[0];
    table.push({
      query: hot.name,
      statements: plans.length,
      'ms (slowest)': Math.round(slowest.ms * 10) / 10,
      rows: slowest.rows,
      'costliest scan': slowest.node,
      'buffers hit/read': `${slowest.hit}/${slowest.read}`,
    });
  }
  process.stdout.write(`${tableToText(table)}\n`);
} finally {
  await prisma.$disconnect();
}

function tableToText(rows: Array<Record<string, string | number>>) {
  const columns = Object.keys(rows[0]);
  const width = columns.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
  const line = (cells: string[]) => cells.map((cell, i) => cell.padEnd(width[i])).join('  ');
  return [
    line(columns),
    line(width.map((w) => '-'.repeat(w))),
    ...rows.map((r) => line(columns.map((c) => String(r[c])))),
  ].join('\n');
}
