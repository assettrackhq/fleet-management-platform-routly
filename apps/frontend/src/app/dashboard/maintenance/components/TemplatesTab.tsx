import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, DeleteConfirmModal, EmptyState, Skeleton } from '@/components/ui';
import {
  useApplyMaintenanceTemplate,
  useCreateMaintenanceTemplate,
  useDeleteMaintenanceTemplate,
  useMaintenanceTemplates,
  useUpdateMaintenanceTemplate,
} from '@/hooks';
import { useRole } from '@/hooks/useRole';
import type {
  MaintenanceTemplateView,
  TemplateApplyInput,
  TemplateApplyResult,
  TemplateInput,
  TemplatePatch,
} from '@/lib/api';
import { MaintenanceError } from './MaintenanceError';
import { TemplateApplyDialog } from './TemplateApplyDialog';
import { TemplateModal } from './TemplateModal';
import { TemplateRow } from './TemplateRow';

/**
 * Reusable service shapes: what they repeat every, whom they stamp onto, and
 * the propagate-on-edit contract. Self-contained — data, modals and toasts —
 * like the journal tab.
 */
export function TemplatesTab() {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const canEdit = isAtLeast('MANAGER');

  const templatesQuery = useMaintenanceTemplates();
  const createMutation = useCreateMaintenanceTemplate();
  const updateMutation = useUpdateMaintenanceTemplate();
  const deleteMutation = useDeleteMaintenanceTemplate();
  const applyMutation = useApplyMaintenanceTemplate();

  const [draft, setDraft] = useState<MaintenanceTemplateView | null>(null);
  const [creating, setCreating] = useState(false);
  const [applying, setApplying] = useState<MaintenanceTemplateView | null>(null);
  const [applyResult, setApplyResult] = useState<TemplateApplyResult | null>(null);
  const [deleting, setDeleting] = useState<MaintenanceTemplateView | null>(null);

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const templates = templatesQuery.data ?? [];

  const save = async (input: TemplateInput | (TemplatePatch & { id: string })) => {
    try {
      if ('id' in input) {
        const { id, ...patch } = input;
        await updateMutation.mutateAsync({ id, input: patch });
      } else {
        await createMutation.mutateAsync(input);
      }
      setDraft(null);
      setCreating(false);
      toast.success(t('maintenance.templateSaved'));
    } catch {
      toast.error(t('maintenance.templateSaveFailed'));
    }
  };

  const apply = async (input: TemplateApplyInput) => {
    if (!applying) return;
    try {
      const result = await applyMutation.mutateAsync({ id: applying.id, input });
      setApplyResult(result);
      toast.success(
        t('maintenance.bulkSummary', {
          created: result.created.length,
          failed: result.failed.length,
        })
      );
    } catch {
      toast.error(t('maintenance.applyFailed'));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await deleteMutation.mutateAsync(deleting.id);
      setDeleting(null);
      toast.success(t('maintenance.templateDeleted'));
    } catch {
      toast.error(t('maintenance.templateDeleteFailed'));
    }
  };

  if (templatesQuery.isLoading) return <Skeleton className="h-44 w-full" />;
  if (templatesQuery.isError) {
    return <MaintenanceError onRetry={() => void templatesQuery.refetch()} />;
  }
  if (templates.length === 0 && !canEdit) {
    return <EmptyState title={t('maintenance.templatesEmpty')} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">{t('maintenance.templatesHint')}</p>
      {canEdit && (
        <div>
          <Button className="min-h-[44px]" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            {t('maintenance.newTemplate')}
          </Button>
        </div>
      )}
      {templates.length === 0 ? (
        <EmptyState title={t('maintenance.templatesEmpty')} />
      ) : (
        <ul className="flex flex-col gap-2">
          {templates.map((template) => (
            <TemplateRow
              key={template.id}
              template={template}
              canEdit={canEdit}
              onApply={() => {
                setApplying(template);
                setApplyResult(null);
              }}
              onEdit={() => setDraft(template)}
              onDelete={() => setDeleting(template)}
            />
          ))}
        </ul>
      )}

      <TemplateModal
        isOpen={creating || draft !== null}
        isLoading={isSaving}
        template={draft}
        onClose={() => {
          setDraft(null);
          setCreating(false);
        }}
        onSubmit={save}
      />

      {/* Mounted per template: a reopened dialog starts with nothing picked. */}
      <TemplateApplyDialog
        key={applying?.id ?? 'closed'}
        isOpen={applying !== null}
        isLoading={applyMutation.isPending}
        template={applying}
        result={applyResult}
        onClose={() => {
          setApplying(null);
          setApplyResult(null);
        }}
        onSubmit={apply}
      />

      <DeleteConfirmModal
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title={t('maintenance.deleteTemplateTitle')}
        message={t('maintenance.deleteTemplateMessage', { name: deleting?.name ?? '' })}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
