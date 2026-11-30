import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { generateEventsReport } from '../events.js';
import type { ReportConfig } from '../types.js';

describe('generateEventsReport', () => {
  it('returns empty report when no vehicles match filters', async () => {
    const prisma = {
      vehicle: { findMany: vi.fn().mockResolvedValue([]) },
      event: { count: vi.fn(), findMany: vi.fn() },
    } as unknown as PrismaClient;

    const config: ReportConfig = {
      reportType: 'EVENTS',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: [],
      from: new Date('2024-01-01T00:00:00Z'),
      to: new Date('2024-01-02T00:00:00Z'),
      vehicleIds: ['vehicle-1'],
      groupIds: [],
      driverIds: [],
    };

    const report = await generateEventsReport(prisma, config);

    expect(report.rows).toHaveLength(0);
    expect(report.totalCount).toBe(0);
    expect(prisma.event.count).not.toHaveBeenCalled();
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });

  it('short-circuits to an empty report (no query) when RBAC scope is empty', async () => {
    // SECURITY: a restricted USER with zero accessible vehicles must NOT trigger
    // an unfiltered, whole-org query. The vehicle lookup must never run.
    const prisma = {
      vehicle: { findMany: vi.fn() },
      event: { count: vi.fn(), findMany: vi.fn() },
    } as unknown as PrismaClient;

    const config: ReportConfig = {
      reportType: 'EVENTS',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: [],
      from: new Date('2024-01-01T00:00:00Z'),
      to: new Date('2024-01-02T00:00:00Z'),
      organizationId: 'org-1',
      restrictedToEmptyScope: true,
    };

    const report = await generateEventsReport(prisma, config);

    expect(report.rows).toHaveLength(0);
    expect(report.totalCount).toBe(0);
    expect(prisma.vehicle.findMany).not.toHaveBeenCalled();
    expect(prisma.event.count).not.toHaveBeenCalled();
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });
});
