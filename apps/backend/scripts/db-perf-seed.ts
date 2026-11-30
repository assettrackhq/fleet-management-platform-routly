/**
 * Seeds a fleet big enough to read query plans from: 500 vehicles over 90 days,
 * with trips, intervals, events, alerts, notifications, audit entries and, for
 * every tenth vehicle, Postgres telemetry. Deterministic (fixed seed, anchored
 * on the start of today UTC) and fast (multi-row inserts, never row by row).
 *
 *   pnpm --filter @routly/backend db:perf-seed [--anchor 2026-10-21]
 *
 * Re-running first removes its own rows, found by the `perf` prefix; it leaves
 * everything else alone. Point DATABASE_URL at a scratch database.
 */
import { createScriptPrismaClient } from '../prisma/client.js';
import { ensurePartitionsBetween } from '../src/services/partitions.js';
import { seedFleet } from './lib/perfFleet.js';
import { seedHistory } from './lib/perfHistory.js';
import { createRng } from './lib/perfRng.js';
import { PERF } from './lib/perfShape.js';
import { createSink } from './lib/perfSink.js';

const anchorArg = process.argv.indexOf('--anchor');
const anchor = new Date(
  anchorArg > 0 ? process.argv[anchorArg + 1] : new Date().toISOString().slice(0, 10)
);
anchor.setUTCHours(0, 0, 0, 0);

if (process.env.NODE_ENV === 'production')
  throw new Error('Refusing to seed a production database.');

const prisma = createScriptPrismaClient();
const started = Date.now();

try {
  const organizations = await prisma.organization.findMany({
    where: { slug: { startsWith: `${PERF.prefix}-` } },
    select: { id: true },
  });
  await prisma.auditLog.deleteMany({
    where: { organizationId: { in: organizations.map((o) => o.id) } },
  });
  await prisma.organization.deleteMany({ where: { id: { in: organizations.map((o) => o.id) } } });
  await prisma.telemetry.deleteMany({ where: { ident: { startsWith: `${PERF.prefix}-` } } });
  await prisma.telemetryHourly.deleteMany({ where: { ident: { startsWith: `${PERF.prefix}-` } } });

  // The history reaches back PERF.days; give each of its periods its own child, as
  // production has, so the plans read the layout they will really read.
  await ensurePartitionsBetween(
    prisma,
    new Date(anchor.getTime() - PERF.days * 86_400_000),
    new Date(anchor.getTime() + 86_400_000)
  );

  const sink = createSink(prisma);
  const rng = createRng(PERF.seed);
  const fleet = await seedFleet(sink, rng);
  await sink.finish();
  await seedHistory(sink, rng, fleet, anchor);
  const counts = await sink.finish();
  // Plans read the table statistics; without this they describe an empty table.
  await prisma.$executeRawUnsafe('ANALYZE');

  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  process.stdout.write(`${JSON.stringify({ seconds: Number(seconds), anchor, counts })}\n`);
} finally {
  await prisma.$disconnect();
}
