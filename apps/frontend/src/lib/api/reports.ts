import { toDateInputValue } from '@/lib/dates';
import { downloadBlobFile } from '@/lib/download';
import { downloadBlob, request, sdk } from './client';
import type { ExportReportRequest, GenerateReportRequest, ReportResponse } from './types';

/**
 * Generate a report (returns JSON)
 */
export async function generateReport(payload: GenerateReportRequest): Promise<ReportResponse> {
  return request(sdk.POST('/v1/reports/generate', { body: payload }));
}

/**
 * Export a report (returns file blob)
 */
async function exportReport(payload: ExportReportRequest): Promise<Blob> {
  return downloadBlob(sdk.POST('/v1/reports/export', { body: payload, parseAs: 'blob' }));
}

/**
 * Download exported report as file
 */
export async function downloadReport(payload: ExportReportRequest): Promise<void> {
  const blob = await exportReport(payload);

  // Create filename
  const timestamp = toDateInputValue(new Date());
  const extMap: Record<string, string> = { csv: 'csv', xlsx: 'xlsx', pdf: 'pdf' };
  const extension = extMap[payload.format] || 'xlsx';
  const filename = `report-${payload.reportType.toLowerCase()}-${timestamp}.${extension}`;

  downloadBlobFile(blob, filename);
}
