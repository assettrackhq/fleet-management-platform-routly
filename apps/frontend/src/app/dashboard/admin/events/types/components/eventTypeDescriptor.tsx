import type { TFunction } from 'i18next';
import { Zap } from 'lucide-react';
import type { RecordDescriptor } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import type { EventTypeWithCategory } from '@/lib/api';
import { ActionsPanel } from '../actions/ActionsPanel';
import { EventTypePanelForm } from './EventTypePanelForm';

interface EventTypeDescriptorOptions {
  eventType?: EventTypeWithCategory;
  onSaved: (row: { id: string }) => void;
  onCancel: () => void;
}

export function eventTypeDescriptor(
  t: TFunction,
  options: EventTypeDescriptorOptions
): RecordDescriptor {
  const { eventType } = options;
  return {
    icon: <Zap className="size-5" />,
    title: eventType?.name ?? t('admin.newEventType'),
    subtitle: eventType?.isSystem ? t('admin.system') : undefined,
    record: { type: 'event-type', id: eventType?.id ?? 'new' },
    sections: [],
    home: () => (
      <EventTypePanelForm
        key={`${eventType?.id ?? 'new'}:${eventType?.updatedAt ?? ''}`}
        {...options}
      />
    ),
    tabs: eventType
      ? [
          {
            id: 'alerts',
            label: t('alerts.actions.tab'),
            render: () => <ActionsPanel eventTypeId={eventType.id} />,
          },
          {
            id: 'timeline',
            label: t('admin.timeline'),
            render: () => <RecordTimeline type="event-type" id={eventType.id} />,
          },
          {
            id: 'notes',
            label: t('admin.notes'),
            render: () => <RecordNotes type="event-type" id={eventType.id} />,
          },
        ]
      : [],
  };
}
