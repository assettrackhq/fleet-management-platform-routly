/** What the generate route is asked, and the envelope every report answers in. */

export interface ReportBody {
  reportType?: string;
  rowGroupBy?: string;
  from?: string;
  to?: string;
  vehicleIds?: string[];
  driverIds?: string[];
  eventTypes?: string[];
  geofenceIds?: string[];
  geofenceMode?: 'inside' | 'outside';
  severities?: string[];
  minValue?: number;
}

export const period = (body: ReportBody) => ({
  from: body.from ?? new Date(Date.now() - 7 * 86_400_000).toISOString(),
  to: body.to ?? new Date().toISOString(),
});

export const envelope = (body: ReportBody, rowGroupBy: string) => ({
  reportType: body.reportType,
  rowGroupBy,
  ...period(body),
  generatedAt: new Date().toISOString(),
});
