import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userKeys } from '@/hooks/useUserPreferences';
import i18n from '@/i18n';
import { authClient } from '@/lib/auth-client';

/**
 * What a person can do to their own account.
 *
 * All of it was already there — Better Auth serves `update-user`,
 * `change-password`, `list-sessions` and `revoke-session` on the same instance
 * the app signs in against. The profile page just never called any of them, and
 * told people to contact an administrator to change their own password.
 */

const sessionKeys = {
  all: ['auth', 'sessions'] as const,
};

export interface ActiveSession {
  id: string;
  token: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/** Every session this account has open, this one included. */
export function useActiveSessions() {
  return useQuery({
    queryKey: sessionKeys.all,
    queryFn: async (): Promise<ActiveSession[]> => {
      const { data, error } = await authClient.listSessions();
      if (error) throw new Error(error.message || i18n.t('profile.sessionsFailed'));
      return (data ?? []) as unknown as ActiveSession[];
    },
    staleTime: 30 * 1000,
  });
}

export function useUpdateDisplayName() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await authClient.updateUser({ name });
      if (error) throw new Error(error.message || i18n.t('profile.nameSaveFailed'));
    },
    onSuccess: () => {
      // The name shows in the sidebar and the top bar as well as here.
      queryClient.invalidateQueries({ queryKey: userKeys.profile() });
    },
  });
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  /** Ends every other session — the point of changing a password under duress. */
  revokeOtherSessions: boolean;
}

/**
 * Better Auth answers a wrong current password with `INVALID_PASSWORD`, which
 * is accurate and says nothing a person can act on.
 */
function readableAuthError(code: string | undefined, fallback: string): string {
  switch (code) {
    case 'INVALID_PASSWORD':
      return i18n.t('profile.wrongCurrentPassword');
    case 'PASSWORD_TOO_SHORT':
      return i18n.t('profile.newPasswordTooShort');
    case 'PASSWORD_TOO_LONG':
      return i18n.t('profile.newPasswordTooLong');
    default:
      return fallback;
  }
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      currentPassword,
      newPassword,
      revokeOtherSessions,
    }: ChangePasswordInput) => {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions,
      });
      if (error) {
        throw new Error(
          readableAuthError(error.code, error.message || i18n.t('profile.passwordChangeFailed'))
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (token: string) => {
      const { error } = await authClient.revokeSession({ token });
      if (error) throw new Error(error.message || i18n.t('profile.sessionEndFailed'));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}

export function useRevokeOtherSessions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { error } = await authClient.revokeOtherSessions();
      if (error) throw new Error(error.message || i18n.t('profile.othersEndFailed'));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}
