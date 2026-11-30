import { downloadBlobFile } from '@/lib/download';
import { downloadBlob, request, sdk } from './client';
import type {
  CreateReportRunRequest,
  ReportRun,
  ReportRunExportQuery,
  ReportRunListResponse,
} from './types';

export function createReportRun(id: string, body: CreateReportRunRequest): Promise<ReportRun> {
  return request(sdk.POST('/v1/reports/templates/{id}/runs', { params: { path: { id } }, body }));
}
export function getReportRun(runId: string): Promise<ReportRun> {
  return request(sdk.GET('/v1/reports/runs/{runId}', { params: { path: { runId } } }));
}
export function getReportRuns(id: string): Promise<ReportRunListResponse> {
  return request(
    sdk.GET('/v1/reports/templates/{id}/runs', { params: { path: { id }, query: { limit: 1 } } })
  );
}
export async function downloadReportRun(runId: string, query: ReportRunExportQuery) {
  const blob = await downloadBlob(
    sdk.GET('/v1/reports/runs/{runId}/export', {
      params: { path: { runId }, query },
      parseAs: 'blob',
    })
  );
  downloadBlobFile(blob, `report-${runId}.${query.format}`);
}
