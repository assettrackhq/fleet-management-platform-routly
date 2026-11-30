import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { generateObjectsReport } from '../objects.js';
import type { ReportConfig } from '../types.js';

describe('generateObjectsReport', () => {
  it('returns empty report when no vehicles match filters', async () => {
    const prisma = {
      vehicle: { findMany: vi.fn().mockResolvedValue([]) },
      $queryRaw: vi.fn(),
    } as unknown as PrismaClient;

    const config: ReportConfig = {
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: [],
      from: new Date('2024-01-01T00:00:00Z'),
      to: new Date('2024-01-02T00:00:00Z'),
      vehicleIds: ['vehicle-1'],
      organizationId: 'org-1',
    };

    const report = await generateObjectsReport(prisma, config);

    expect(report.rows).toHaveLength(0);
    expect(report.totals.eventCount).toBe(0);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('short-circuits to an empty report (no query) when RBAC scope is empty', async () => {
    // SECURITY: a restricted USER with zero accessible vehicles must NOT trigger
    // an unfiltered, whole-org aggregation. Neither the vehicle lookup nor the
    // raw aggregation query may run.
    const prisma = {
      vehicle: { findMany: vi.fn() },
      $queryRaw: vi.fn(),
    } as unknown as PrismaClient;

    const config: ReportConfig = {
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: [],
      from: new Date('2024-01-01T00:00:00Z'),
      to: new Date('2024-01-02T00:00:00Z'),
      organizationId: 'org-1',
      restrictedToEmptyScope: true,
    };

    const report = await generateObjectsReport(prisma, config);

    expect(report.rows).toHaveLength(0);
    expect(report.totals.eventCount).toBe(0);
    expect(prisma.vehicle.findMany).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
