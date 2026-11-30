import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { presetById, ReportRunner } from '@/components/reports';
import { ScreenHeader } from '@/components/ui';
import { SafeArea, Text, View } from '@/tw';

/**
 * Running one of the ready-made reports.
 *
 * The same shape as running a saved one, and deliberately so: the definition
 * comes from wherever it comes from, the rest is `ReportRunner`.
 */

export default function PresetReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();

  const preset = presetById(String(id));

  if (!preset) {
    return (
      <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
        <ScreenHeader title={t('reports.title')} onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-center text-callout text-surface-500 dark:text-surface-400">
            {t('reports.gone')}
          </Text>
        </View>
      </SafeArea>
    );
  }

  return (
    <ReportRunner
      title={t(preset.nameKey as 'reports.presets.tripHistory.name')}
      description={t(preset.descriptionKey as 'reports.presets.tripHistory.description')}
      definition={{
        reportType: preset.reportType,
        rowGroupBy: preset.rowGroupBy,
        columns: preset.columns,
        eventTypes: preset.eventTypes,
      }}
      onBack={() => router.back()}
    />
  );
}
