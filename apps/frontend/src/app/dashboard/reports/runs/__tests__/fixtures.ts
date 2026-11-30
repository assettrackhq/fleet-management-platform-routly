import type { ReportResponse, ReportRun } from '@/lib/api/types';

export const result: ReportResponse = {
  reportType: 'OBJECTS',
  rowGroupBy: 'VEHICLE',
  from: '2026-09-01T00:00:00.000Z',
  to: '2026-09-07T23:59:59.000Z',
  generatedAt: '2026-09-08T10:00:00.000Z',
  rows: [{ id: 'v1', name: 'Truck 01', tripCount: 3, totalDistance: 12.5 }],
  totals: { tripCount: 3, totalDistance: 12.5 },
};
export const run: ReportRun = {
  id: 'run-1',
  organizationId: 'org-1',
  templateId: 'template-1',
  templateName: 'Dispatch report',
  trigger: 'MANUAL',
  requestedById: 'dispatcher-1',
  requestedBy: { name: 'Dispatcher', email: 'dispatcher@example.com' },
  parameters: { from: result.from, to: result.to, vehicleIds: ['v1'] },
  status: 'SUCCEEDED',
  startedAt: result.generatedAt,
  finishedAt: result.generatedAt,
  rowCount: 1,
  error: null,
  result,
  resultExpiresAt: '2026-09-15T10:00:00.000Z',
  resultExpired: false,
  resultRestricted: false,
  createdAt: result.generatedAt,
  deliveries: [],
};
