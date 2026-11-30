import { describe, expect, it, vi } from 'vitest';
import { resultExpiry } from '../runs/index.js';

const at = new Date('2026-10-01T00:00:00.000Z');
describe('report payload retention settings', () => {
  it('uses the org setting ahead of the deployment default', async () => {
    const prisma = { orgSetting: { findUnique: vi.fn(async () => ({ value: 2 })) } };
    expect(await resultExpiry(prisma as never, 'org', at)).toEqual(
      new Date('2026-10-03T00:00:00.000Z')
    );
  });

  it('defaults to seven days when neither setting nor env is valid', async () => {
    const before = process.env.REPORT_RESULT_RETENTION_DAYS;
    process.env.REPORT_RESULT_RETENTION_DAYS = 'invalid';
    try {
      const prisma = { orgSetting: { findUnique: vi.fn(async () => null) } };
      expect(await resultExpiry(prisma as never, 'org', at)).toEqual(
        new Date('2026-10-08T00:00:00.000Z')
      );
    } finally {
      if (before === undefined) delete process.env.REPORT_RESULT_RETENTION_DAYS;
      else process.env.REPORT_RESULT_RETENTION_DAYS = before;
    }
  });
});
