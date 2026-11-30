import type { PrismaClient } from '@prisma/client';
import { olderThan } from './timelineCursor.js';
import type { TimelineItem } from './timelineItem.js';
import type { SourcePage } from './timelineSources.js';

export async function runItems(prisma: PrismaClient, page: SourcePage): Promise<TimelineItem[]> {
  const rows = await prisma.reportRun.findMany({
    where: {
      organizationId: page.organizationId,
      templateId: page.id,
      ...olderThan(page.cursor, 'runs:', 'createdAt'),
    },
    select: {
      id: true,
      createdAt: true,
      status: true,
      trigger: true,
      startedAt: true,
      finishedAt: true,
      requestedBy: { select: { name: true, email: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: page.take,
  });
  return rows.map((run) => ({
    id: `runs:${run.id}`,
    kind: 'runs',
    runId: run.id,
    requestedBy: run.requestedBy,
    at: run.createdAt.toISOString(),
    actor: {
      type: run.trigger === 'SCHEDULE' ? 'SYSTEM' : run.trigger === 'API' ? 'API_KEY' : 'USER',
      name: run.requestedBy?.name ?? run.requestedBy?.email ?? null,
    },
    summary: `${run.trigger} report run · ${run.status}`,
    status: run.status,
    trigger: run.trigger,
    durationMs:
      run.finishedAt && run.startedAt ? run.finishedAt.getTime() - run.startedAt.getTime() : null,
  }));
}
