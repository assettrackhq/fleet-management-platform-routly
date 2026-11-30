import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardSkeletonList, ScreenHeader } from '@/components/ui';
import { WHITE } from '@/design/colors';
import { usePageContent } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { useUpdatePreferences, useUserPreferences } from '@/hooks';
import { SafeArea, ScrollView, Switch, Text, View } from '@/tw';
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type UpdateUserPreferences,
} from '@/types';

/**
 * Which events raise a notification, and whether they also arrive by email.
 *
 * This screen shows exactly what the server can act on. Push and SMS switches
 * would do nothing: push and SMS have no delivery path at all, and the API
 * neither returns nor accepts the preferences shape they would need.
 */

const categoryTitle = (category: NotificationCategory) =>
  `notificationSettings.categories.${category}.title` as 'notificationSettings.categories.fuel.title';

const categoryHint = (category: NotificationCategory) =>
  `notificationSettings.categories.${category}.description` as 'notificationSettings.categories.fuel.description';

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function NotificationsScreen() {
  const palette = usePalette();
  const content = usePageContent();
  const { t } = useTranslation();
  const router = useRouter();
  const { data: preferences, isLoading } = useUserPreferences();
  const { mutate: updatePreferences, isPending } = useUpdatePreferences();

  // The API takes one flat boolean per channel and category. The key is built
  // rather than written out because seven categories times two channels is
  // fourteen cases; the cast keeps the contract's exact keys while the
  // template keeps them from being listed twice.
  const toggle = useCallback(
    (channel: 'InApp' | 'Email', category: NotificationCategory, value: boolean) => {
      const key = `notify${channel}${capitalise(category)}` as keyof UpdateUserPreferences;
      updatePreferences({ [key]: value } as UpdateUserPreferences);
    },
    [updatePreferences]
  );

  if (isLoading || !preferences) {
    return (
      <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
        <ScreenHeader title={t('settings.notifications')} onBack={() => router.back()} />
        <View className="px-4">
          <CardSkeletonList count={2} lines={5} />
        </View>
      </SafeArea>
    );
  }

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('settings.notifications')} onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={content}>
        <Card className="mb-6">
          <Text className="text-subhead font-medium text-surface-500 dark:text-surface-400 mb-1">
            {t('notificationSettings.inApp')}
          </Text>
          <Text className="text-caption text-surface-400 dark:text-surface-400 mb-4">
            {t('notificationSettings.inAppHint')}
          </Text>

          {NOTIFICATION_CATEGORIES.map((category, index) => (
            <View
              key={category}
              className={
                'flex-row items-center justify-between py-3' +
                (index < NOTIFICATION_CATEGORIES.length - 1
                  ? ' border-b border-surface-200 dark:border-surface-750'
                  : '')
              }
            >
              <View className="flex-1 pr-4">
                <Text className="text-body text-surface-900 dark:text-surface-100">
                  {t(categoryTitle(category))}
                </Text>
                <Text className="text-subhead text-surface-500 dark:text-surface-400">
                  {t(categoryHint(category))}
                </Text>
              </View>
              <Switch
                value={preferences.notifications.inApp[category]}
                disabled={isPending}
                onValueChange={(value: boolean) => toggle('InApp', category, value)}
                // FleetSight's switch: the accent when on, the control
                // outline's grey when off, and a white thumb either way.
                trackColor={{ false: palette.control, true: palette.accent }}
                thumbColor={WHITE}
                ios_backgroundColor={palette.control}
              />
            </View>
          ))}
        </Card>

        <Card className="mb-6">
          <Text className="text-subhead font-medium text-surface-500 dark:text-surface-400 mb-1">
            {t('notificationSettings.emailChannel')}
          </Text>
          <Text className="text-caption text-surface-400 dark:text-surface-400 mb-4">
            {t('notificationSettings.emailHint')}
          </Text>

          {NOTIFICATION_CATEGORIES.map((category, index) => (
            <View
              key={category}
              className={
                'flex-row items-center justify-between py-3' +
                (index < NOTIFICATION_CATEGORIES.length - 1
                  ? ' border-b border-surface-200 dark:border-surface-750'
                  : '')
              }
            >
              <View className="flex-1 pr-4">
                <Text className="text-body text-surface-900 dark:text-surface-100">
                  {t(categoryTitle(category))}
                </Text>
              </View>
              <Switch
                value={preferences.notifications.email[category]}
                disabled={isPending}
                onValueChange={(value: boolean) => toggle('Email', category, value)}
                // FleetSight's switch: the accent when on, the control
                // outline's grey when off, and a white thumb either way.
                trackColor={{ false: palette.control, true: palette.accent }}
                thumbColor={WHITE}
                ios_backgroundColor={palette.control}
              />
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeArea>
  );
}
