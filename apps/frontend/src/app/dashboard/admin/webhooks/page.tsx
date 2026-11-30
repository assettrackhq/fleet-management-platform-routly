import { Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DeleteConfirmModal,
  PageBody,
  PageHeader,
  PageShell,
  SecretReveal,
} from '@/components/ui';
import { DeliveriesDrawer, WebhookFormModal, WebhookTable } from './components';
import { useWebhooksPage } from './hooks';

export default function WebhooksPage() {
  const { t } = useTranslation();
  const page = useWebhooksPage();

  return (
    <PageShell>
      <PageBody fill>
        <PageHeader
          title={t('admin.webhooks')}
          description={
            page.hasFailed ? undefined : t('common.totalCount', { count: page.webhooks.length })
          }
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => page.refetch()}
                aria-label={t('admin.refreshWebhooks')}
              >
                <RefreshCw className={`w-4 h-4 ${page.isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button onClick={page.openCreate}>
                <Plus className="w-4 h-4" />
                {t('admin.addWebhook')}
              </Button>
            </>
          }
        />

        <WebhookTable
          webhooks={page.webhooks}
          isLoading={page.isLoading}
          hasFailed={page.hasFailed}
          onRetry={() => page.refetch()}
          togglingId={page.togglingId}
          testingId={page.testingId}
          rotatingId={page.rotatingId}
          onToggle={page.toggleEnabled}
          onEdit={page.openEdit}
          onDelete={page.askDelete}
          onTest={page.sendTest}
          onRotate={page.rotateSecret}
          onViewDeliveries={page.setDeliveriesFor}
        />
      </PageBody>

      <WebhookFormModal
        isOpen={page.isFormOpen}
        webhook={page.editing ?? undefined}
        isLoading={page.isSaving}
        onClose={page.closeForm}
        onSubmit={page.submit}
      />

      <DeliveriesDrawer webhook={page.deliveriesFor} onClose={() => page.setDeliveriesFor(null)} />

      <SecretReveal
        isOpen={page.revealedSecret !== null}
        secret={page.revealedSecret ?? ''}
        onClose={page.clearSecret}
      />

      <DeleteConfirmModal
        isOpen={!!page.deleting}
        onClose={() => page.cancelDelete()}
        onConfirm={page.remove}
        title={t('admin.deleteWebhook')}
        message={
          page.deleting
            ? t('admin.deleteWebhookConfirm', { url: page.deleting.url })
            : t('admin.deleteWebhookFallback')
        }
        isLoading={page.isDeleting}
      />
    </PageShell>
  );
}
