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
import { ApiKeyTable, CreateKeyModal } from './components';
import { useApiKeysPage } from './hooks';

export default function ApiKeysPage() {
  const { t } = useTranslation();
  const page = useApiKeysPage();

  return (
    <PageShell>
      <PageBody fill>
        <PageHeader
          title={t('apiKeys.title')}
          description={t('apiKeys.subtitle')}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => page.refetch()}
                aria-label={t('common.refresh')}
              >
                <RefreshCw className={`h-4 w-4 ${page.isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button onClick={page.openCreate}>
                <Plus className="h-4 w-4" />
                {t('apiKeys.newKey')}
              </Button>
            </>
          }
        />

        <ApiKeyTable
          keys={page.keys}
          isLoading={page.isLoading}
          hasFailed={page.hasFailed}
          onRetry={() => page.refetch()}
          revokingId={page.revokingId}
          onRevoke={page.setRevoking}
        />
      </PageBody>

      <CreateKeyModal
        isOpen={page.isFormOpen}
        isLoading={page.isCreating}
        roles={page.grantableRoles}
        onClose={page.closeForm}
        onSubmit={page.create}
      />

      <SecretReveal
        isOpen={page.issuedToken !== null}
        secret={page.issuedToken ?? ''}
        onClose={page.clearToken}
        title={t('apiKeys.tokenTitle')}
        warning={t('apiKeys.tokenWarning')}
        copyLabel={t('apiKeys.copyToken')}
      />

      <DeleteConfirmModal
        isOpen={!!page.revoking}
        onClose={() => page.setRevoking(null)}
        onConfirm={page.confirmRevoke}
        title={t('apiKeys.revokeTitle')}
        message={t('apiKeys.revokeMessage', { name: page.revoking?.name ?? '' })}
        confirmLabel={t('apiKeys.revoke')}
        isLoading={page.isRevoking}
      />
    </PageShell>
  );
}
