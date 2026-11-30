import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

/**
 * A glyph per notification type.
 *
 * The web panel (`apps/frontend/.../dashboard/components/NotificationItem.tsx`)
 * maps its maintenance reminders to a wrench and names no DOCUMENT_* entry,
 * so document expiries there fall back to the generic circle. This is the
 * same family on this side: maintenance and document rows draw their own
 * glyph, and everything unmapped keeps the bell the card already used.
 */
export const NOTIFICATION_ICONS: Record<string, ComponentProps<typeof Ionicons>['name']> = {
  MAINTENANCE_DUE: 'construct',
  MAINTENANCE_OVERDUE: 'construct',
  DOCUMENT_EXPIRING: 'document-text',
  DOCUMENT_EXPIRED: 'document-text',
};

export const NOTIFICATION_FALLBACK_ICON: ComponentProps<typeof Ionicons>['name'] = 'notifications';
