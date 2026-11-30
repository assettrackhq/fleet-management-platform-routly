import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCreateEventType, useRole, useUpdateEventType } from '@/hooks';
import type { EventTypeWithCategory } from '@/lib/api';
import { editScope, eventTypePayload } from '../payload';
import type { EventTypeFormData } from '../types';
import { EventTypeForm } from './EventTypeForm';

interface EventTypePanelFormProps {
  eventType?: EventTypeWithCategory;
  onSaved: (row: { id: string }) => void;
  onCancel: () => void;
}

/** The configuration form of one event type, saving where the panel shows it. */
export function EventTypePanelForm({ eventType, onSaved, onCancel }: EventTypePanelFormProps) {
  const { t } = useTranslation();
  const { isAdmin, isSuperAdmin } = useRole();
  const scope = editScope(eventType, isSuperAdmin, isAdmin);
  const create = useCreateEventType();
  const update = useUpdateEventType();

  const submit = async (formData: EventTypeFormData) => {
    // A system type is shared by every organization: an org admin changes only
    // its display, saved as this organization's own (the form locks the rest).
    const data = eventTypePayload(formData, scope);
    try {
      if (eventType) await update.mutateAsync({ id: eventType.id, data });
      const saved =
        eventType ?? (await create.mutateAsync(data as Parameters<typeof create.mutateAsync>[0]));
      toast.success(eventType ? t('admin.eventTypeUpdated') : t('admin.eventTypeCreated'));
      onSaved(saved);
    } catch {
      toast.error(eventType ? t('admin.eventTypeUpdateFailed') : t('admin.eventTypeCreateFailed'));
    }
  };

  return (
    <EventTypeForm
      eventType={eventType}
      scope={scope}
      onSubmit={submit}
      onCancel={onCancel}
      isLoading={create.isPending || update.isPending}
    />
  );
}
