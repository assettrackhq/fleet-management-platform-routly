import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { readTimeline } from '../timelinePage.js';

interface Row {
  id: string;
  createdAt: Date;
}

type Bound = Date | { lt: Date };
interface Where {
  OR?: Array<{ createdAt: Bound; id?: { lt: string } }>;
}

function matches(row: Row, where: Where): boolean {
  if (!where.OR) return true;
  return where.OR.some(({ createdAt, id }) => {
    const at = row.createdAt.getTime();
    const timeOk =
      createdAt instanceof Date ? at === createdAt.getTime() : at < createdAt.lt.getTime();
    return timeOk && (!id || row.id < id.lt);
  });
}

/** Mimics `findMany` with the cursor `where`, `[createdAt desc, id desc]` and `take`. */
function table<T extends Row>(rows: T[]) {
  return {
    findMany: vi.fn(async ({ where, take }: { where: Where; take: number }) =>
      rows
        .filter((row) => matches(row, where))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1))
        .slice(0, take)
    ),
  };
}

const pad = (n: number) => String(n).padStart(4, '0');
// Three rows per second, so ties on `at` cross pages and sources.
const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, Math.floor(n / 3)));

const audits = Array.from({ length: 250 }, (_, n) => ({
  id: `a${pad(n)}`,
  createdAt: at(n),
  actorId: null,
  actorType: 'USER',
  action: 'UPDATE',
  changes: { before: { name: n }, after: { name: n + 1 } },
}));
const notes = Array.from({ length: 40 }, (_, n) => ({
  id: `n${pad(n)}`,
  createdAt: at(n * 6),
  authorId: 'u1',
  authorName: 'Ann',
  body: `note ${n}`,
}));

const prisma = {
  auditLog: table(audits),
  recordNote: table(notes),
  user: { findMany: vi.fn() },
  vehicle: { findUnique: vi.fn().mockResolvedValue({ createdAt: at(0) }) },
} as unknown as PrismaClient;

async function walk(limit: number, kind?: 'change' | 'note') {
  const seen: string[] = [];
  let cursor: string | undefined;
  for (let pages = 0; pages < 500; pages++) {
    const page = await readTimeline(prisma, 'org-1', 'vehicle', 'veh-1', { limit, cursor, kind });
    expect(page.data.length).toBeLessThanOrEqual(limit);
    seen.push(...page.data.map((item) => item.id));
    if (!page.nextCursor) return seen;
    cursor = page.nextCursor;
  }
  throw new Error('timeline never ran out');
}

describe('readTimeline', () => {
  it('pages a record with more than 200 changes through its whole history', async () => {
    for (const limit of [50, 7, 200]) {
      const seen = await walk(limit);
      expect(seen).toHaveLength(250 + 40 + 1);
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen[seen.length - 1]).toBe('change:a0000');
      expect(seen).toContain('lifecycle:vehicle:veh-1');
      expect(seen).toContain('note:n0000');
    }
  });

  it('keeps a kind filter across pages', async () => {
    const changes = await walk(30, 'change');
    expect(changes).toHaveLength(250);
    expect(changes.every((id) => id.startsWith('change:'))).toBe(true);
    expect(await walk(30, 'note')).toHaveLength(40);
  });

  it('starts over on a cursor it cannot read', async () => {
    const page = await readTimeline(prisma, 'org-1', 'vehicle', 'veh-1', {
      limit: 5,
      cursor: 'not-a-cursor',
    });
    expect(page.data.map((item) => item.id)).toEqual([
      'change:a0249',
      'change:a0248',
      'change:a0247',
      'change:a0246',
      'change:a0245',
    ]);
  });
});
