import { useMutation, useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/api';
import type { GenerateReportParams } from '@/types';

export function useReportTemplates(enabled = true) {
  return useQuery({
    queryKey: ['reports', 'templates'],
    queryFn: () => reportsApi.getTemplates(),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

/**
 * Running a report is a mutation rather than a query: it is work the server
 * does on request, it is not cached against a key anyone would reuse, and
 * asking twice should mean running it twice.
 */
export function useGenerateReport() {
  return useMutation({
    mutationFn: (params: GenerateReportParams) => reportsApi.generate(params),
  });
}
