import { zodResolver } from '@hookform/resolvers/zod';
import { ModalShell, Switch } from '@routly/ui';
import type { ParseKeys } from 'i18next';
import { Loader2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Input, Label } from '@/components/ui';
import { MultiSelectCombobox, type MultiSelectOption } from '@/components/ui/MultiSelectCombobox';
import type { CreateWebhookInput, UpdateWebhookInput, WebhookSubscriptionView } from '@/lib/api';
import { EventTypes } from '@/lib/api/types';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { HeadersEditor } from './HeadersEditor';
import {
  type HeaderPair,
  headersToPairs,
  pairsToHeaders,
  type WebhookFormData,
  webhookFormSchema,
} from './types';

interface WebhookFormModalProps {
  isOpen: boolean;
  webhook?: WebhookSubscriptionView;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (data: CreateWebhookInput | UpdateWebhookInput) => Promise<void>;
}

export function WebhookFormModal({
  isOpen,
  webhook,
  isLoading,
  onClose,
  onSubmit,
}: WebhookFormModalProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const eventLabel = useEventTypeLabel();
  // Built here rather than at module scope: the labels are translated, and a
  // module-level constant is read once, before a language is chosen.
  const eventOptions: MultiSelectOption[] = useMemo(
    () => EventTypes.map((type) => ({ value: type, label: eventLabel(type) })),
    [eventLabel]
  );
  const [filters, setFilters] = useState<string[]>([]);
  const [headers, setHeaders] = useState<HeaderPair[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isDirty },
  } = useForm<WebhookFormData>({
    resolver: zodResolver(webhookFormSchema),
    defaultValues: { url: '', isEnabled: true },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({ url: webhook?.url ?? '', isEnabled: webhook?.isEnabled ?? true });
    setFilters(webhook?.eventTypeFilters ?? []);
    setHeaders(headersToPairs(webhook?.headers ?? {}));
  }, [isOpen, webhook, reset]);

  const isEnabled = useWatch({ control, name: 'isEnabled' });

  if (!isOpen) return null;

  const submit = handleSubmit(async (data) => {
    await onSubmit({
      url: data.url,
      isEnabled: data.isEnabled,
      eventTypeFilters: filters,
      headers: pairsToHeaders(headers),
    });
  });

  return (
    <ModalShell onClose={onClose} isBusy={isLoading} dirty={isDirty} className="max-w-lg">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 className="text-lg font-semibold text-foreground">
          {webhook ? t('admin.editWebhook') : t('admin.newWebhook')}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          disabled={isLoading}
          aria-label={t('common.closeModal')}
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </Button>
      </div>

      <form onSubmit={submit} className="flex flex-col flex-1 overflow-hidden">
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div>
            <Label htmlFor={`${fieldId}-url`} className="mb-1 block">
              {t('admin.endpointUrl')}
            </Label>
            <Input
              id={`${fieldId}-url`}
              className="w-full"
              {...register('url')}
              type="url"
              placeholder="https://example.com/webhooks/routly"
            />
            {errors.url && (
              <p className="mt-1 text-sm text-error">{t(errors.url.message as ParseKeys)}</p>
            )}
          </div>

          <div>
            <Label className="mb-1 block">{t('admin.eventTypes')}</Label>
            <MultiSelectCombobox
              ariaLabel={t('admin.eventTypes')}
              options={eventOptions}
              value={filters}
              onChange={setFilters}
              placeholder={t('admin.allEvents')}
              allSelectedLabel={t('common.allEvents')}
            />
            <p className="mt-1 text-xs text-muted-foreground">{t('admin.allEventTypesHint')}</p>
          </div>

          <HeadersEditor pairs={headers} onChange={setHeaders} />

          <div className="flex items-center justify-between">
            <Label htmlFor={`${fieldId}-enabled`}>{t('admin.enabled')}</Label>
            <Switch
              id={`${fieldId}-enabled`}
              checked={isEnabled}
              onCheckedChange={(v) => setValue('isEnabled', v)}
              aria-label={t('admin.enabled')}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <Button variant="ghost" type="button" onClick={onClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            {webhook ? t('common.saveChanges') : t('admin.createWebhook')}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
