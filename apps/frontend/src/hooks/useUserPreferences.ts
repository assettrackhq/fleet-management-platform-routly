import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import {
  getUserPreferences,
  getUserProfile,
  type UpdateUserPreferencesInput,
  updateUserPreferences,
} from '@/lib/api';

// Query keys factory
export const userKeys = {
  all: ['users'] as const,
  profile: () => [...userKeys.all, 'profile'] as const,
  preferences: () => [...userKeys.all, 'preferences'] as const,
};

/**
 * Hook to fetch current user profile
 */
export function useUserProfile() {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: userKeys.profile(),
    queryFn: getUserProfile,
    enabled: isAuthenticated && !isLoading,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to fetch user preferences
 */
export function useUserPreferences() {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: userKeys.preferences(),
    queryFn: getUserPreferences,
    enabled: isAuthenticated && !isLoading,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to update user preferences
 */
export function useUpdateUserPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateUserPreferencesInput) => updateUserPreferences(data),
    onSuccess: () => {
      // Invalidate preferences query
      queryClient.invalidateQueries({ queryKey: userKeys.preferences() });
    },
  });
}
