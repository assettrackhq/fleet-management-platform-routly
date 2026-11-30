import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api';
import { useAuth } from '@/providers/AuthProvider';
import type { UpdateUserPreferences } from '@/types';

/**
 * The user's profile and preferences.
 *
 * Whether anyone is signed in comes from the Better Auth session rather than a
 * store of our own — one source, and it survives a restart because the session
 * lives in the keychain.
 */

// Query keys
const userKeys = {
  all: ['user'] as const,
  me: () => [...userKeys.all, 'me'] as const,
  preferences: () => [...userKeys.all, 'preferences'] as const,
};

// Current user profile hook
export function useCurrentUser() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: userKeys.me(),
    queryFn: () => authApi.getMe(),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });
}

// User preferences hook
export function useUserPreferences() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: userKeys.preferences(),
    queryFn: () => authApi.getPreferences(),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Update preferences mutation
export function useUpdatePreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateUserPreferences) => authApi.updatePreferences(data),
    onSuccess: (preferences) => {
      queryClient.setQueryData(userKeys.preferences(), preferences);
    },
  });
}
