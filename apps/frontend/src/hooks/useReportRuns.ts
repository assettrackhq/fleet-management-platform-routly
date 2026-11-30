import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import {
  createReportRun,
  downloadReportRun,
  getReportRun,
  getReportRuns,
} from '@/lib/api/reportRuns';
import type { CreateReportRunRequest, ReportRunExportQuery } from '@/lib/api/types';
import { recordTimelineKeys, reportRunKeys } from '@/lib/queryKeys';

export function useReportRun(id: string | null) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: reportRunKeys.detail(id),
    enabled: Boolean(id),
    queryFn: () => getReportRun(id ?? ''),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'SUCCEEDED' || status === 'FAILED' ? false : 1000;
    },
  });
  const status = query.data?.status;
  useEffect(() => {
    if (status === 'SUCCEEDED' || status === 'FAILED') {
      void client.invalidateQueries({ queryKey: recordTimelineKeys.all });
      void client.invalidateQueries({ queryKey: reportRunKeys.latests() });
    }
  }, [client, status]);
  return query;
}
export function useLatestReportRun(id: string) {
  return useQuery({ queryKey: reportRunKeys.latest(id), queryFn: () => getReportRuns(id) });
}
export function useCreateReportRun() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, parameters }: { id: string; parameters: CreateReportRunRequest }) =>
      createReportRun(id, parameters),
    onSuccess: async (run) => {
      client.setQueryData(reportRunKeys.detail(run.id), run);
      await client.invalidateQueries({ queryKey: recordTimelineKeys.all });
      await client.invalidateQueries({ queryKey: reportRunKeys.latests() });
    },
  });
}
export function useExportReportRun(id: string) {
  return useMutation({ mutationFn: (query: ReportRunExportQuery) => downloadReportRun(id, query) });
}
