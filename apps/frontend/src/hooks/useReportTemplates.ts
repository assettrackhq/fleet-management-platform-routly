import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createReportTemplate,
  deleteReportTemplate,
  duplicateReportTemplate,
  getReportTemplate,
  getReportTemplates,
  type TemplateInput,
  updateReportTemplate,
} from '@/lib/api/reportTemplates';
import { recordTimelineKeys, reportTemplateKeys } from '@/lib/queryKeys';

export function useReportTemplates() {
  return useQuery({ queryKey: reportTemplateKeys.all, queryFn: getReportTemplates });
}
export function useReportTemplate(id: string) {
  return useQuery({
    queryKey: reportTemplateKeys.detail(id),
    queryFn: () => getReportTemplate(id),
    enabled: id !== 'new',
  });
}
export function useTemplateMutations() {
  const client = useQueryClient();
  const onSuccess = async () => {
    await client.invalidateQueries({ queryKey: reportTemplateKeys.all });
    void client.invalidateQueries({ queryKey: recordTimelineKeys.all });
  };
  return {
    create: useMutation({ mutationFn: createReportTemplate, onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: TemplateInput }) =>
        updateReportTemplate(id, input),
      onSuccess,
    }),
    duplicate: useMutation({ mutationFn: duplicateReportTemplate, onSuccess }),
    remove: useMutation({ mutationFn: deleteReportTemplate, onSuccess }),
  };
}
