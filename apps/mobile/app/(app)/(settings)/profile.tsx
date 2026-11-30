import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Card, CardSkeletonList, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { useCurrentUser } from '@/hooks';
import { SafeArea, ScrollView, Text, View } from '@/tw';

/**
 * The signed-in account.
 *
 * This screen was an edit form for a first name, last name and phone number
 * that the API neither returns nor accepts: it posted to `PATCH /v1/users/me`,
 * a route that does not exist, so "Save changes" always failed. An account is
 * one name and one email, and both are managed by an administrator in the web
 * app — so this now shows the account rather than pretending to edit it.
 */

export default function ProfileScreen() {
  const content = usePageContent();
  const { t } = useTranslation();
  const router = useRouter();
  const { data: user, isLoading } = useCurrentUser();

  if (isLoading) {
    return (
      <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
        <ScreenHeader title={t('settings.profile')} onBack={() => router.back()} />
        <View className="px-4">
          <CardSkeletonList count={2} lines={3} />
        </View>
      </SafeArea>
    );
  }

  const initial = (user?.name?.[0] ?? user?.email?.[0] ?? '?').toUpperCase();

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('settings.profile')} onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={content}>
        <View className="mb-6 items-center">
          <View className="mb-3 h-24 w-24 items-center justify-center rounded-full bg-surface-100 dark:bg-surface-800">
            <Text className="text-display font-semibold text-surface-900 dark:text-surface-100">
              {initial}
            </Text>
          </View>
          <Text className="text-headline font-semibold text-surface-900 dark:text-surface-100">
            {user?.name || user?.email}
          </Text>
          {user?.role && (
            <Text className="text-subhead text-surface-500 dark:text-surface-400">
              {user.role.replace('_', ' ').toLowerCase()}
            </Text>
          )}
        </View>

        <Card className="mb-6">
          <Text className="mb-4 text-subhead font-medium text-surface-500 dark:text-surface-400">
            {t('profile.account')}
          </Text>

          <Field
            icon="person-outline"
            label={t('profile.name')}
            value={user?.name || t('common.notAvailable')}
          />
          <Field
            icon="mail-outline"
            label={t('profile.email')}
            value={user?.email || t('common.notAvailable')}
          />
          <Field
            icon="business-outline"
            label={t('profile.organization')}
            value={user?.organization?.name || t('common.notAvailable')}
          />

          <Text className="mt-3 text-caption text-surface-500 dark:text-surface-400">
            {t('profile.managedByAdmin')}
          </Text>
        </Card>
      </ScrollView>
    </SafeArea>
  );
}

function Field({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  const palette = usePalette();
  return (
    <View className="mb-3">
      <Text className="mb-1.5 text-caption text-surface-500 dark:text-surface-400">{label}</Text>
      <View className="flex-row items-center rounded-card bg-surface-100 px-4 py-3 dark:bg-surface-800">
        <Ionicons name={icon} size={16} color={palette.textFaint} />
        <Text className="ml-2 flex-1 text-surface-900 dark:text-surface-100" numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}
