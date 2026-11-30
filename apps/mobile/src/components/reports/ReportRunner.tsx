import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { REPORT_TABLE_MAX_ROWS, ReportTable } from '@/components/insights';
import { Button, FilterChips, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { useGenerateReport, usePeriodOptions } from '@/hooks';
import * as haptics from '@/lib/haptics';
import { type Period, rangeFor } from '@/lib/range';
import { shareReportCsv } from '@/lib/share';
import { SafeArea, ScrollView, Text, View } from '@/tw';
import type { GenerateReportParams, ReportRow } from '@/types';

interface ReportRunnerProps {
  title: string;
  description?: string;
  /** Everything about the report except the period, which is asked for here. */
  definition: Omit<GenerateReportParams, 'from' | 'to'>;
  onBack: () => void;
}

/**
 * The run-and-share body of a report screen, for a saved report and a preset
 * alike.
 *
 * The period is asked for here because "which week" is the thing that changes
 * when you are standing in a car park, and the result is shown before it can be
 * sent. Sharing a report nobody has looked at is how a wrong week reaches a
 * customer.
 */
export function ReportRunner({ title, description, definition, onBack }: ReportRunnerProps) {
  const content = usePageContent();
  const { t } = useTranslation();
  const periodOptions = usePeriodOptions();
  const [period, setPeriod] = useState<Period>('week');
  const [isSharing, setIsSharing] = useState(false);
  const { mutate: generate, data: result, isPending, reset } = useGenerateReport();

  const handleRun = () => {
    haptics.impact();
    generate(
      { ...definition, ...rangeFor(period) },
      { onSuccess: () => haptics.success(), onError: () => haptics.error() }
    );
  };

  const handleShare = async () => {
    if (!result) return;
    setIsSharing(true);
    const outcome = await shareReportCsv(title, result.rows as ReportRow[]);
    setIsSharing(false);
    if (outcome.ok) haptics.success();
    else {
      haptics.error();
      Alert.alert(t('reports.couldNotShare'), outcome.reason ?? '');
    }
  };

  // A result belongs to the period it was run for; changing the period makes
  // the figures on screen answer a question nobody asked any more.
  const handlePeriodChange = useCallback(
    (next: Period) => {
      setPeriod(next);
      reset();
    },
    [reset]
  );

  const rows = result?.rows ?? [];

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={title} onBack={onBack} />

      <View className="py-2">
        <FilterChips
          options={periodOptions}
          selected={period}
          onChange={handlePeriodChange}
          label={t('reports.period')}
        />
      </View>

      <ScrollView className="flex-1" contentContainerStyle={content}>
        {description && (
          <Text className="mb-3 text-subhead text-surface-500 dark:text-surface-400">
            {description}
          </Text>
        )}

        <Button
          title={
            isPending ? t('reports.running') : t('reports.run', { period: t(`periods.${period}`) })
          }
          onPress={handleRun}
          loading={isPending}
          size="lg"
          className="mb-4"
        />

        {result && (
          <>
            <ReportTable rows={rows as ReportRow[]} />

            {rows.length > REPORT_TABLE_MAX_ROWS && (
              <Text className="mb-3 px-4 text-footnote text-surface-500 dark:text-surface-400">
                {t('reports.showingFirst', { shown: REPORT_TABLE_MAX_ROWS, total: rows.length })}
              </Text>
            )}

            <Button
              title={isSharing ? t('reports.preparing') : t('reports.share')}
              variant="secondary"
              size="lg"
              loading={isSharing}
              disabled={rows.length === 0}
              onPress={handleShare}
            />
          </>
        )}
      </ScrollView>
    </SafeArea>
  );
}
