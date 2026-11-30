import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { GlyphTile, PressableCard, SeverityBadge } from '@/components/ui';
import { formatRelativeTime } from '@/lib/format';
import { Text, View } from '@/tw';
import type { AppNotification } from '@/types';
import { NOTIFICATION_FALLBACK_ICON, NOTIFICATION_ICONS } from './icons';

/**
 * One alert.
 *
 * A notification carries its own title, message and severity — unlike an
 * event, which carries a type and a payload. The alerts screen lists
 * notifications, not events: events have no severity to colour by.
 */

interface NotificationCardProps {
  notification: AppNotification;
  /** Given the notification so the caller's handler can stay one function. */
  onPress?: (notification: AppNotification) => void;
}

/**
 * `useTranslation` is here for the subscription, not for `t`: this row is
 * memoised and its words come from `lib/`, which reads the current language at
 * call time. Without a subscription it keeps whatever language it first
 * rendered in when the stored choice arrives a moment later.
 */
function NotificationCardRow({ notification, onPress }: NotificationCardProps) {
  useTranslation();

  // The backend composes the title as "Harsh Cornering: T 207 VMZ", so naming
  // the vehicle again underneath printed the plate twice in every row. It is
  // only worth saying where the title has not said it.
  const vehicleName = notification.vehicle?.name;
  const isVehicleNamedAlready = Boolean(vehicleName && notification.title.includes(vehicleName));

  return (
    <PressableCard onPress={onPress && (() => onPress(notification))} className="mb-3">
      <View className="flex-row items-start">
        <GlyphTile
          icon={NOTIFICATION_ICONS[notification.type] ?? NOTIFICATION_FALLBACK_ICON}
          tone={notification.severity}
          className="mr-3"
        />

        <View className="flex-1">
          <View className="mb-1 flex-row items-center justify-between">
            <Text className="flex-1 text-body font-medium text-surface-900 dark:text-surface-100">
              {notification.title}
            </Text>
            {!notification.isRead && (
              <View className="ml-2 h-2 w-2 rounded-full bg-primary-600 dark:bg-primary-400" />
            )}
          </View>

          <Text className="text-subhead text-surface-600 dark:text-surface-400" numberOfLines={3}>
            {notification.message}
          </Text>

          <View className="mt-2 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <SeverityBadge severity={notification.severity} size="sm" />
              {vehicleName && !isVehicleNamedAlready && (
                <Text className="ml-2 text-caption text-surface-500 dark:text-surface-400">
                  {vehicleName}
                </Text>
              )}
            </View>
            <Text className="text-caption text-surface-500 dark:text-surface-400">
              {formatRelativeTime(notification.createdAt)}
            </Text>
          </View>
        </View>
      </View>
    </PressableCard>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising. Without it a keystroke in a search field
 * re-renders every visible card, none of whose data changed.
 */
export const NotificationCard = memo(NotificationCardRow);
