import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  useCancelCommand,
  useCommandCapabilities,
  useCommandTemplates,
  useDeleteCommandTemplate,
  useSaveCommandTemplate,
  useSendCommand,
  useVehicleCommands,
} from '@/hooks';
import { useRole } from '@/hooks/useRole';
import type { CommandTemplateView, DeviceCommandType, SendCommandInput } from '@/lib/api';

/** The order they are offered in: routine first, the engine cut last. */
const COMMAND_ORDER: DeviceCommandType[] = [
  'REQUEST_POSITION',
  'OUTPUT_ON',
  'OUTPUT_OFF',
  'ENGINE_RESUME',
  'REBOOT',
  'CUSTOM',
  'ENGINE_STOP',
];

/** How long a queued command may wait for an offline tracker, in seconds. */
export const TTL_OPTIONS = [3600, 86400, 604800] as const;

/** Commands that take a vehicle off the road, and get a confirmation. */
export const DESTRUCTIVE: DeviceCommandType[] = ['ENGINE_STOP', 'REBOOT'];

export function useCommandsPanel(vehicleId: string, provider: string | null) {
  const { t } = useTranslation();
  const { isAdmin } = useRole();
  const { data: capabilities, isLoading: isLoadingCapabilities } = useCommandCapabilities();
  const history = useVehicleCommands(vehicleId);
  const send = useSendCommand(vehicleId);
  const cancel = useCancelCommand(vehicleId);
  const templates = useCommandTemplates(vehicleId);
  const saveTemplate = useSaveCommandTemplate(vehicleId);
  const removeTemplate = useDeleteCommandTemplate(vehicleId);

  const [confirming, setConfirming] = useState<DeviceCommandType | null>(null);
  const [customText, setCustomText] = useState('');
  const [ttlSeconds, setTtlSeconds] = useState<number>(86400);
  const [templateName, setTemplateName] = useState<string | null>(null);

  const gateway = capabilities?.data.find((row) => row.provider === provider);
  const adminOnly = capabilities?.adminOnly ?? [];

  // Only what this gateway can actually carry, in the order above. A button
  // that answers 400 is worse than no button.
  const available = COMMAND_ORDER.filter((type) => gateway?.supports.includes(type));

  const dispatch = async (input: SendCommandInput) => {
    try {
      await send.mutateAsync({ ...input, ttlSeconds });
      toast.success(t('commands.sent'));
      if (input.type === 'CUSTOM' && templateName?.trim()) {
        await saveTemplate.mutateAsync({ ...input, ttlSeconds, name: templateName.trim() });
        toast.success(t('commands.templateSaved'));
      }
      setTemplateName(null);
      setConfirming(null);
      setCustomText('');
    } catch (error) {
      // The server's own words: "The vehicle is moving at 62 km/h" is the
      // whole answer, and rewriting it here would lose the number.
      toast.error(error instanceof Error ? error.message : t('commands.failed'));
    }
  };

  const run = (type: DeviceCommandType) => {
    if (DESTRUCTIVE.includes(type)) {
      setConfirming(type);
      return;
    }
    void dispatch({ type, ...(type === 'CUSTOM' ? { text: customText.trim() } : {}) });
  };

  /** A saved command is an ordinary send: same confirmation, same checks. */
  const runTemplate = (template: CommandTemplateView) => {
    const { type, payload } = template;
    if (DESTRUCTIVE.includes(type)) {
      setConfirming(type);
      return;
    }
    void dispatch({
      type,
      ...(typeof payload?.text === 'string' ? { text: payload.text } : {}),
      ...(typeof payload?.index === 'number' ? { index: payload.index } : {}),
    });
  };

  return {
    templates: templates.data ?? [],
    runTemplate,
    templateName,
    setTemplateName,
    removeTemplate: (id: string) => removeTemplate.mutate(id),
    isConfigured: !!gateway,
    isLoading: isLoadingCapabilities,
    available,
    isDisabled: (type: DeviceCommandType) => adminOnly.includes(type) && !isAdmin,
    isSending: send.isPending,
    run,
    confirming,
    cancelConfirm: () => setConfirming(null),
    confirm: () => confirming && dispatch({ type: confirming }),
    customText,
    setCustomText,
    ttlSeconds,
    setTtlSeconds,
    cancel: async (commandId: string) => {
      try {
        await cancel.mutateAsync(commandId);
        toast.success(t('commands.cancelled'));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('commands.failed'));
      }
    },
    history: history.data ?? [],
    isLoadingHistory: history.isLoading,
  };
}
