import { useMutation } from '@tanstack/react-query';
import {
  applyMaintenanceTemplate,
  createMaintenanceTemplate,
  deleteMaintenanceTemplate,
  type TemplateApplyInput,
  type TemplateInput,
  type TemplatePatch,
  updateMaintenanceTemplate,
} from '@/lib/api';
import { useInvalidateMaintenance } from './useMaintenanceKeys';

export function useCreateMaintenanceTemplate() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (input: TemplateInput) => createMaintenanceTemplate(input),
    onSuccess: invalidate,
  });
}

export function useUpdateMaintenanceTemplate() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TemplatePatch }) =>
      updateMaintenanceTemplate(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteMaintenanceTemplate() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (id: string) => deleteMaintenanceTemplate(id),
    onSuccess: invalidate,
  });
}

/** Stamp plans from a template onto vehicles or a group. */
export function useApplyMaintenanceTemplate() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TemplateApplyInput }) =>
      applyMaintenanceTemplate(id, input),
    onSuccess: invalidate,
  });
}
