import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RecordListWithPanel } from '@/components/records/RecordListWithPanel';
import { useRecordSelection } from '@/components/records/useRecordSelection';
import { Button, DeleteConfirmModal, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useReportTemplates, useTemplateMutations } from '@/hooks/useReportTemplates';
import type { ReportTemplate } from '@/lib/api/types';
import { templateColumns, templateDescriptor } from './components';

export default function ReportsPage() {
  const { t } = useTranslation();
  const query = useReportTemplates();
  const mutations = useTemplateMutations();
  const [deleting, setDeleting] = useState<ReportTemplate | null>(null);
  const selection = useRecordSelection();
  const { selectedId, select } = selection;
  const rows = query.data?.data ?? [];
  const selected = rows.find((row) => row.id === selectedId);
  const duplicate = async (row: ReportTemplate) => {
    try {
      const result = await mutations.duplicate.mutateAsync(row.id);
      select(result.id);
    } catch {
      toast.error(t('reports.duplicateFailed'));
    }
  };
  const descriptor =
    selectedId && (selectedId === 'new' || selected) && query.data
      ? templateDescriptor(t, {
          template: selected,
          timeZone: query.data.organizationTimeZone,
          onSaved: (row) => select(row.id),
          onCancel: () => select(null),
        })
      : null;
  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('reports.title')}
          description={t('reports.subtitle')}
          actions={
            <Button className="min-h-11" disabled={!query.data} onClick={() => select('new')}>
              {t('reports.newTemplate')}
            </Button>
          }
        />
        <RecordListWithPanel
          selection={selection}
          descriptor={descriptor}
          tableId="report-templates"
          columns={templateColumns(t, {
            duplicate,
            remove: setDeleting,
            pending: mutations.duplicate.isPending || mutations.remove.isPending,
            timeZone: query.data?.organizationTimeZone ?? 'UTC',
          })}
          rows={rows}
          emptyTitle={t('reports.noTemplates')}
          error={query.error?.message ?? null}
          errorTitle={t('reports.loadFailed')}
          onRetry={() => void query.refetch()}
          isLoading={query.isLoading}
          countText={t('reports.templateCount', { count: rows.length })}
        />
        <DeleteConfirmModal
          isOpen={Boolean(deleting)}
          onClose={() => setDeleting(null)}
          title={t('reports.deleteTemplate')}
          message={t('reports.confirmDelete', { name: deleting?.name })}
          confirmLabel={t('reports.delete')}
          cancelLabel={t('reports.cancel')}
          isLoading={mutations.remove.isPending}
          onConfirm={async () => {
            if (!deleting) return;
            try {
              await mutations.remove.mutateAsync(deleting.id);
              if (selectedId === deleting.id) select(null);
              setDeleting(null);
            } catch {
              toast.error(t('reports.deleteFailed'));
            }
          }}
        />
      </PageBody>
    </PageShell>
  );
}
