import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ReportRunner } from '@/components/reports';
import { CardSkeletonList, ScreenHeader } from '@/components/ui';
import { useReportTemplates } from '@/hooks';
import { SafeArea, Text, View } from '@/tw';

/**
 * Running one report template.
 *
 * The period is asked for in `ReportRunner` rather than taken from the saved
 * definition: the report says what to measure, and everything else comes from
 * the definition untouched.
 */

export default function ReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();

  const { data, isLoading } = useReportTemplates();
  const report = data?.data.find((entry) => entry.id === id);

  if (isLoading) {
    return (
      <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
        <ScreenHeader title={t('reports.title')} onBack={() => router.back()} />
        <View className="px-4">
          <CardSkeletonList count={2} lines={3} />
        </View>
      </SafeArea>
    );
  }

  if (!report) {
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
      title={report.name}
      description={report.description || undefined}
      // Scope, geofences and violation filters replay the saved definition.
      definition={{
        ...report.config,
        reportType: report.reportType,
        rowGroupBy: report.rowGroupBy,
      }}
      onBack={() => router.back()}
    />
  );
}
