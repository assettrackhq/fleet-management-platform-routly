import { maintenanceReportResponse } from '../handlers/maintenance/report';
import { drivingScoreReportResponse, violationsReportResponse } from './driving';
import { eventsReportResponse } from './events';
import { reportResponse } from './objects';
import type { ReportBody } from './shared';

/**
 * `POST /v1/reports/generate`, per report type: each answers in the rows the
 * backend sends for it, so every preview renders the table it was built for.
 */
export function generateReportResponse(body: ReportBody & { columns?: string[] }) {
  switch (body.reportType) {
    case 'MAINTENANCE':
      return maintenanceReportResponse(body);
    case 'DRIVING_SCORE':
      return drivingScoreReportResponse(body);
    case 'VIOLATIONS':
      return violationsReportResponse(body);
    case 'EVENTS':
      return eventsReportResponse(body);
    default:
      return reportResponse(body);
  }
}
