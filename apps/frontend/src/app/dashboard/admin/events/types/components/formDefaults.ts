import type { EventTypeWithCategory } from '@/lib/api';
import type { EventTypeFormData, Severity, TriggerType } from '../types';
import { eventTypeDisplay } from './display';
import { defaultTriggerConfig } from './triggerDefaults';

/** The form's values for an event type, or for a new one when there is none. */
export function formDefaults(eventType: EventTypeWithCategory | undefined): EventTypeFormData {
  return {
    domain: eventType?.domain ?? 'GENERAL',
    name: eventType?.name ?? '',
    slug: eventType?.slug ?? '',
    description: eventType?.description ?? '',
    triggerType: (eventType?.triggerType as TriggerType) ?? 'THRESHOLD',
    triggerConfig: eventType?.triggerConfig ?? defaultTriggerConfig('THRESHOLD'),
    outputConfig: (eventType?.outputConfig as unknown as EventTypeFormData['outputConfig']) ?? {
      sensors: [],
    },
    severity: (eventType?.severity as Severity) ?? 'LOW',
    isActive: eventType?.isActive ?? true,
    stateMode: eventType?.stateMode ?? null,
    display: eventTypeDisplay(eventType),
  };
}
