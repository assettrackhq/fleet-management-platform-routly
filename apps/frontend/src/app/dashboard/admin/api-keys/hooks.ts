import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useApiKeys, useCreateApiKey, useRevokeApiKey } from '@/hooks';
import { useRole } from '@/hooks/useRole';
import type { ApiKeyRole, ApiKeyView, CreateApiKeyInput } from '@/lib/api';
import { loadFailed } from '@/lib/loadFailed';

/** Ascending, matching the backend's own ranking. */
const ROLES: ApiKeyRole[] = ['USER', 'MANAGER', 'ADMIN'];

export function useApiKeysPage() {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const query = useApiKeys();
  const { data, isLoading, isFetching, refetch } = query;
  const createMutation = useCreateApiKey();
  const revokeMutation = useRevokeApiKey();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyView | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // The backend refuses a role above the caller's own; offering it here would
  // only be a button that answers 403.
  const ceiling = isAtLeast('ADMIN') ? ROLES.length : 1;
  const grantableRoles = ROLES.slice(0, ceiling);

  const create = async (input: CreateApiKeyInput) => {
    try {
      const created = await createMutation.mutateAsync(input);
      setIsFormOpen(false);
      // Straight into the reveal: this is the only moment the secret exists
      // outside the caller's hands, and closing the form without showing it
      // would mean issuing another.
      setIssuedToken(created.token);
      toast.success(t('apiKeys.created'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('apiKeys.createFailed'));
    }
  };

  const confirmRevoke = async () => {
    if (!revoking) return;
    setRevokingId(revoking.id);
    try {
      await revokeMutation.mutateAsync(revoking.id);
      toast.success(t('apiKeys.revoked'));
      setRevoking(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('apiKeys.revokeFailed'));
    } finally {
      setRevokingId(null);
    }
  };

  return {
    keys: data ?? [],
    isLoading,
    isFetching,
    hasFailed: loadFailed(query),
    refetch,
    grantableRoles,
    isFormOpen,
    openCreate: () => setIsFormOpen(true),
    closeForm: () => setIsFormOpen(false),
    isCreating: createMutation.isPending,
    create,
    issuedToken,
    clearToken: () => setIssuedToken(null),
    revoking,
    setRevoking,
    revokingId,
    isRevoking: revokeMutation.isPending,
    confirmRevoke,
  };
}
