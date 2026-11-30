import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteLogo,
  getBrandingSettings,
  type UpdateBrandingSettingsInput,
  updateBrandingSettings,
  uploadLogo,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';

const brandingKeys = {
  all: ['branding'] as const,
  settings: () => [...brandingKeys.all, 'settings'] as const,
};

export function useBrandingSettings(enabled = true) {
  return useQuery({
    queryKey: brandingKeys.settings(),
    queryFn: getBrandingSettings,
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useUpdateBrandingSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateBrandingSettingsInput) => updateBrandingSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandingKeys.settings() });
    },
  });
}

export function useUploadLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadLogo(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandingKeys.settings() });
    },
  });
}

export function useDeleteLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteLogo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: brandingKeys.settings() });
    },
  });
}
