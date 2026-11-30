import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ListPlaceholder, PressableCard, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { useReportTemplates } from '@/hooks';
import i18n from '@/i18n';
import { formatRelativeTime } from '@/lib/format';
import * as haptics from '@/lib/haptics';
import { FlatList, RefreshControl, SafeArea, Text, View } from '@/tw';
import { AnimatedView, FadeIn } from '@/tw/animated';
import type { ReportTemplate } from '@/types';

/**
 * Reports somebody already built.
 *
 * There is no builder here, and that is a decision rather than a gap: a report
 * is a choice of type, grouping, columns, metrics and period, which is five
 * controls that belong side by side on a desk. Running one that exists, from a
 * customer's car park, and sending it on — that is the part of reporting a
 * phone is better at than a laptop, and it is all this screen does.
 */

function scheduleLine(report: ReportTemplate): string {
  if (report.isDefault) return i18n.t('reports.systemTemplate');
  if (report.lastRunAt)
    return i18n.t('reports.lastRun', { when: formatRelativeTime(report.lastRunAt) });
  if (report.scheduleLabel) return report.scheduleLabel;
  return i18n.t('reports.neverRun');
}

export default function ReportsScreen() {
  const palette = usePalette();
  const content = usePageContent();
  const { t } = useTranslation();
  const router = useRouter();
  const { data, isLoading, isFetching, refetch } = useReportTemplates();
  const reports = data?.data ?? [];

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={t('reports.title')}
        subtitle={isLoading ? undefined : t('reports.templateCount', { count: reports.length })}
        onBack={() => router.back()}
      />

      <FlatList
        data={reports}
        keyExtractor={(item: ReportTemplate) => item.id}
        renderItem={({ item }: { item: ReportTemplate }) => (
          <AnimatedView entering={FadeIn.duration(180)}>
            <PressableCard
              className="mb-3 flex-row items-center"
              onPress={() => {
                haptics.selection();
                router.push(`/report/${item.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={item.name}
            >
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-chip bg-surface-100 dark:bg-surface-800">
                <Ionicons name="document-text-outline" size={20} color={palette.textSecondary} />
              </View>
              <View className="flex-1">
                <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
                  {item.name}
                </Text>
                <Text className="text-footnote text-surface-500 dark:text-surface-400">
                  {scheduleLine(item)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textFaint} />
            </PressableCard>
          </AnimatedView>
        )}
        ListEmptyComponent={
          <ListPlaceholder isLoading={isLoading} message={t('reports.noTemplates')} count={2} />
        }
        contentContainerStyle={content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={refetch} />
        }
      />
    </SafeArea>
  );
}
