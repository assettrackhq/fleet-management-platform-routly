import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  useCreateWebhook,
  useCrudPage,
  useDeleteWebhook,
  useTestWebhook,
  useUpdateWebhook,
  useWebhooks,
} from '@/hooks';
import type { CreateWebhookInput, UpdateWebhookInput, WebhookSubscriptionView } from '@/lib/api';
import { loadFailed } from '@/lib/loadFailed';

/** Encapsulates the webhook page's data + mutation orchestration. */
export function useWebhooksPage() {
  const { t } = useTranslation();
  const query = useWebhooks();
  const { data, isLoading, isFetching, refetch } = query;
  const createMutation = useCreateWebhook();
  const updateMutation = useUpdateWebhook();
  const deleteMutation = useDeleteWebhook();
  const testMutation = useTestWebhook();

  const crud = useCrudPage<WebhookSubscriptionView>();
  const [deliveriesFor, setDeliveriesFor] = useState<WebhookSubscriptionView | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [rotatingId, setRotatingId] = useState<string | null>(null);

  const submit = (input: CreateWebhookInput | UpdateWebhookInput) =>
    crud.save(
      async (webhook) => {
        if (webhook) return updateMutation.mutateAsync({ id: webhook.id, data: input });
        const created = await createMutation.mutateAsync(input as CreateWebhookInput);
        // Shown once, after the form closes: the server never returns it again.
        if (created.secret) setRevealedSecret(created.secret);
      },
      crud.editing
        ? { success: t('admin.webhookUpdated'), failure: t('admin.webhookUpdateFailed') }
        : { success: t('admin.webhookCreated'), failure: t('admin.webhookCreateFailed') }
    );

  const toggleEnabled = async (webhook: WebhookSubscriptionView) => {
    setTogglingId(webhook.id);
    try {
      await updateMutation.mutateAsync({ id: webhook.id, data: { isEnabled: !webhook.isEnabled } });
    } catch {
      toast.error(t('admin.webhookUpdateFailed'));
    } finally {
      setTogglingId(null);
    }
  };

  const remove = () =>
    crud.confirmDelete((webhook) => deleteMutation.mutateAsync(webhook.id), {
      success: t('admin.webhookDeleted'),
      failure: t('admin.webhookDeleteFailed'),
    });

  const sendTest = async (webhook: WebhookSubscriptionView) => {
    setTestingId(webhook.id);
    try {
      const result = await testMutation.mutateAsync(webhook.id);
      if (result.status === 'DELIVERED') {
        toast.success(t('admin.webhookTestDelivered', { code: result.statusCode ?? 200 }));
      } else {
        toast.error(
          t('admin.webhookTestFailedWith', {
            status: result.status.toLowerCase(),
            reason: result.failureReason ?? t('admin.webhookNoResponse'),
          })
        );
      }
    } catch {
      toast.error(t('admin.webhookTestFailed'));
    } finally {
      setTestingId(null);
    }
  };

  const rotateSecret = async (webhook: WebhookSubscriptionView) => {
    setRotatingId(webhook.id);
    try {
      const updated = await updateMutation.mutateAsync({
        id: webhook.id,
        data: { rotateSecret: true },
      });
      toast.success(t('admin.webhookSecretRotated'));
      if (updated.secret) setRevealedSecret(updated.secret);
    } catch {
      toast.error(t('admin.webhookSecretRotateFailed'));
    } finally {
      setRotatingId(null);
    }
  };

  return {
    webhooks: data ?? [],
    isLoading,
    isFetching,
    hasFailed: loadFailed(query),
    refetch,
    isSaving: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    ...crud,
    deliveriesFor,
    revealedSecret,
    togglingId,
    testingId,
    rotatingId,
    submit,
    toggleEnabled,
    remove,
    setDeliveriesFor,
    sendTest,
    rotateSecret,
    clearSecret: () => setRevealedSecret(null),
  };
}
