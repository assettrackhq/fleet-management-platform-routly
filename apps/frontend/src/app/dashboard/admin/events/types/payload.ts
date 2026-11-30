import type { EventTypeWithCategory } from '@/lib/api';
import type { EventTypeFormData } from './types';

/**
 * What the API lets this person change on this event type.
 *
 * - `all`: a custom type, every field.
 * - `system`: a system type edited by a SUPER_ADMIN — everything but the slug
 *   and the trigger, which the API locks on system types for everyone.
 * - `display`: a system type edited by an org admin — only the display, saved
 *   as this organization's own; the API refuses any other field with a 403.
 * - `view`: a manager, who may read the type and manage its alert actions but
 *   not change the type itself.
 */
export type EditScope = 'all' | 'system' | 'display' | 'view';

export function editScope(
  eventType: Pick<EventTypeWithCategory, 'isSystem'> | undefined,
  isSuperAdmin: boolean,
  canWrite = true
): EditScope {
  if (!canWrite) return 'view';
  if (!eventType?.isSystem) return 'all';
  return isSuperAdmin ? 'system' : 'display';
}

/** The request body for a save, holding only what `scope` lets the API accept. */
export function eventTypePayload(formData: EventTypeFormData, scope: EditScope) {
  const displayConfig = {
    showOnMap: formData.display.showOnMap,
    showInUnitList: formData.display.showInUnitList,
    color: formData.display.color,
    icon: formData.display.icon,
    priority: formData.display.priority,
    holdMinutes: formData.display.holdMinutes,
  };
  if (scope === 'display' || scope === 'view') return { displayConfig };

  // A PATCH replaces outputConfig whole, so send every setting the tab shows.
  const outputConfig = { sensors: formData.outputConfig.sensors ?? [] };

  const shared = {
    domain: formData.domain,
    name: formData.name,
    description: formData.description || null,
    severity: formData.severity,
    isActive: formData.isActive,
    outputConfig,
    displayConfig,
  };
  if (scope === 'system') return shared;

  return {
    ...shared,
    slug: formData.slug,
    triggerType: formData.triggerType,
    triggerConfig: formData.triggerConfig,
    stateMode: formData.stateMode,
  };
}
