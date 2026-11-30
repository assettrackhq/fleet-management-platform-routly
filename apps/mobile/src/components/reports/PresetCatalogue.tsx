import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Card, SectionLabel } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { PRESET_CATEGORIES, REPORT_PRESETS } from './presets';

/**
 * Reports somebody can recognise, grouped by what they are trying to find out.
 *
 * The phone's Reports screen opened on whatever had been saved from a desktop,
 * which for most fleets is nothing. A catalogue is what every comparable
 * product opens on, and it is the difference between a feature somebody finds
 * on their first day and one they are told about in training.
 *
 * Each row says what question it answers, not what it measures. "Trips,
 * distance and speed for every vehicle" is a description a fleet manager can
 * act on; `tripCount, totalDistance, maxSpeed` is the same sentence written
 * for the server.
 */

export function PresetCatalogue() {
  const { t } = useTranslation();
  const router = useRouter();
  const palette = usePalette();

  return (
    <View>
      {PRESET_CATEGORIES.map((category) => {
        const presets = REPORT_PRESETS.filter((preset) => preset.category === category.id);

        return (
          <View key={category.id} className="mb-4">
            <SectionLabel>{t(category.labelKey as 'reports.categories.activity')}</SectionLabel>

            <Card className="overflow-hidden p-0">
              {presets.map((preset, index) => (
                <Pressable
                  key={preset.id}
                  className={`min-h-[56px] flex-row items-center px-4 py-3 active:bg-surface-100 dark:active:bg-surface-800 ${
                    index === presets.length - 1
                      ? ''
                      : 'border-b border-surface-200 dark:border-surface-750'
                  }`}
                  onPress={() => {
                    haptics.selection();
                    router.push(`/preset/${preset.id}`);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t(preset.nameKey as 'reports.presets.tripHistory.name')}
                >
                  <View className="flex-1">
                    <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
                      {t(preset.nameKey as 'reports.presets.tripHistory.name')}
                    </Text>
                    <Text className="mt-0.5 text-footnote text-surface-500 dark:text-surface-400">
                      {t(preset.descriptionKey as 'reports.presets.tripHistory.description')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={palette.textFaint} />
                </Pressable>
              ))}
            </Card>
          </View>
        );
      })}
    </View>
  );
}
