import { z } from 'zod';
import { queryBoolean } from './query.js';

// ============================================
// Notification Severity Enum
// ============================================

export const NotificationSeveritySchema = z.enum(['INFO', 'WARNING', 'CRITICAL']);
export type NotificationSeverity = z.infer<typeof NotificationSeveritySchema>;

// ============================================
// Query Params Schema
// ============================================

export const NotificationsQueryParamsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
  isRead: queryBoolean.optional(),
  type: z.string().optional(),
  severity: NotificationSeveritySchema.optional(),
});

export type NotificationsQueryParams = z.infer<typeof NotificationsQueryParamsSchema>;
