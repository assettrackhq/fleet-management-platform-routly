import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type CreateTemplateInput,
  cancelVehicleCommand,
  createCommandTemplate,
  deleteCommandTemplate,
  getCommandCapabilities,
  getCommandTemplates,
  getVehicleCommands,
  type SendCommandInput,
  sendVehicleCommand,
} from '@/lib/api';

const commandKeys = {
  all: ['device-commands'] as const,
  capabilities: () => [...commandKeys.all, 'capabilities'] as const,
  forVehicle: (vehicleId: string) => [...commandKeys.all, 'vehicle', vehicleId] as const,
  templates: (vehicleId: string) => [...commandKeys.all, 'templates', vehicleId] as const,
};

/**
 * Which gateways this deployment can send to.
 *
 * Effectively static — it comes from environment variables — so it is cached
 * for the session rather than refetched behind every screen that asks.
 */
export function useCommandCapabilities() {
  return useQuery({
    queryKey: commandKeys.capabilities(),
    queryFn: getCommandCapabilities,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useVehicleCommands(vehicleId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: commandKeys.forVehicle(vehicleId),
    queryFn: () => getVehicleCommands(vehicleId),
    staleTime: 15 * 1000,
    enabled: options.enabled ?? true,
  });
}

export function useSendCommand(vehicleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SendCommandInput) => sendVehicleCommand(vehicleId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commandKeys.forVehicle(vehicleId) }),
  });
}

export function useCancelCommand(vehicleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelVehicleCommand,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commandKeys.forVehicle(vehicleId) }),
  });
}

export function useCommandTemplates(vehicleId: string) {
  return useQuery({
    queryKey: commandKeys.templates(vehicleId),
    queryFn: () => getCommandTemplates(vehicleId),
    staleTime: 60 * 1000,
  });
}

export function useSaveCommandTemplate(vehicleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTemplateInput) => createCommandTemplate(vehicleId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commandKeys.templates(vehicleId) }),
  });
}

export function useDeleteCommandTemplate(vehicleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCommandTemplate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commandKeys.templates(vehicleId) }),
  });
}
