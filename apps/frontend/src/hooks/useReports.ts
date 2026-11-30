import { useMutation } from '@tanstack/react-query';
import { downloadReport, type ExportReportRequest } from '@/lib/api';

/**
 * Hook to export/download a report
 */
export function useExportReport() {
  return useMutation({
    mutationFn: (request: ExportReportRequest) => downloadReport(request),
  });
}
