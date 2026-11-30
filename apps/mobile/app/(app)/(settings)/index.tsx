import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { ProfileCard, SettingsGroup, SettingsRow, useSettingsOptions } from '@/components/settings';
import { ActionSheet, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import type { LanguageCode } from '@/i18n';
import * as haptics from '@/lib/haptics';
import { useAuth } from '@/providers';
import { useSettingsStore } from '@/stores/settingsStore';
import { Pressable, SafeArea, ScrollView, Text } from '@/tw';

/**
 * Settings.
 *
 * Appearance and units open a picker rather than cycling through their values
 * on tap, which hides three states behind one control, with no way to see the
 * options or to go back a step. Signing out asks first: it is the one action on
 * this screen that cannot be undone without knowing a password.
 */

type Picker = 'theme' | 'units' | 'language' | null;

export default function SettingsScreen() {
  const palette = usePalette();
  const content = usePageContent();
  const router = useRouter();
  const { signOut, isDemo } = useAuth();
  const { t } = useTranslation();
  const { theme, setTheme, distanceUnit, setDistanceUnit, language, setLanguage } =
    useSettingsStore();
  const [picker, setPicker] = useState<Picker>(null);

  const { themes, units, languages } = useSettingsOptions();

  const handleSignOut = useCallback(() => {
    // Leaving the demo costs nothing and asks for nothing, so warning about a
    // password would be describing an account the viewer does not have.
    const body = isDemo ? t('settings.leaveDemoBody') : t('settings.signOutBody');

    Alert.alert(isDemo ? t('settings.leaveDemoTitle') : t('settings.signOutTitle'), body, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: isDemo ? t('settings.leaveDemo') : t('settings.signOut'),
        style: 'destructive',
        onPress: async () => {
          haptics.impact();
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }, [signOut, router, t, isDemo]);

  const themeLabel = themes.find((entry) => entry.value === theme)?.label ?? '';
  const unitLabel = units.find((entry) => entry.value === distanceUnit)?.label ?? '';
  const languageLabel = languages.find((entry) => entry.value === language)?.label ?? '';

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('settings.title')} />

      <ScrollView className="flex-1" contentContainerStyle={content}>
        <ProfileCard />

        <SettingsGroup title={t('settings.account')}>
          <SettingsRow
            icon="person-outline"
            label={t('settings.profile')}
            onPress={() => router.push('/profile')}
          />
          <SettingsRow
            icon="notifications-outline"
            label={t('settings.notifications')}
            description={t('settings.notificationsHint')}
            onPress={() => router.push('/notifications')}
            isLast
          />
        </SettingsGroup>

        <SettingsGroup title={t('settings.preferences')}>
          <SettingsRow
            icon="contrast-outline"
            label={t('settings.appearance')}
            value={themeLabel}
            onPress={() => setPicker('theme')}
          />
          <SettingsRow
            icon="speedometer-outline"
            label={t('settings.units')}
            value={unitLabel}
            onPress={() => setPicker('units')}
          />
          <SettingsRow
            icon="language-outline"
            label={t('settings.language')}
            value={languageLabel}
            onPress={() => setPicker('language')}
            isLast
          />
        </SettingsGroup>

        <SettingsGroup title={t('settings.about')}>
          <SettingsRow
            icon="information-circle-outline"
            label={t('common.version')}
            value="1.0.0"
            isLast
          />
        </SettingsGroup>

        <Pressable
          className="min-h-[48px] flex-row items-center justify-center rounded-full border border-surface-200 bg-white active:bg-surface-100 dark:border-surface-750 dark:bg-surface-850 dark:active:bg-surface-800"
          onPress={handleSignOut}
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={18} color={palette.danger} />
          <Text className="ml-2 text-callout font-semibold text-danger-600 dark:text-danger-400">
            {isDemo ? t('settings.leaveDemo') : t('settings.signOut')}
          </Text>
        </Pressable>
      </ScrollView>

      <ActionSheet
        isOpen={picker === 'theme'}
        title={t('settings.appearance')}
        options={themes}
        selected={theme}
        onSelect={(value) => {
          setTheme(value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />

      <ActionSheet
        isOpen={picker === 'units'}
        title={t('settings.units')}
        options={units}
        selected={distanceUnit}
        onSelect={(value) => {
          setDistanceUnit(value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />

      <ActionSheet
        isOpen={picker === 'language'}
        title={t('settings.language')}
        options={languages}
        selected={language}
        onSelect={(value) => {
          setLanguage(value as LanguageCode);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </SafeArea>
  );
}
