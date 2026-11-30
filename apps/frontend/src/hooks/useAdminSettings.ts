import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getFuelSettings,
  getStatusSettings,
  type UpdateFuelSettingsInput,
  type UpdateStatusSettingsInput,
  updateFuelSettings,
  updateStatusSettings,
} from '@/lib/api';

const adminSettingsKeys = {
  all: ['admin-settings'] as const,
  status: () => [...adminSettingsKeys.all, 'status'] as const,
  fuel: () => [...adminSettingsKeys.all, 'fuel'] as const,
};

export function useStatusSettings(enabled = true) {
  return useQuery({
    queryKey: adminSettingsKeys.status(),
    queryFn: getStatusSettings,
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useUpdateStatusSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateStatusSettingsInput) => updateStatusSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminSettingsKeys.status() });
    },
  });
}

export function useFuelSettings(enabled = true) {
  return useQuery({
    queryKey: adminSettingsKeys.fuel(),
    queryFn: getFuelSettings,
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useUpdateFuelSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateFuelSettingsInput) => updateFuelSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminSettingsKeys.fuel() });
    },
  });
}
