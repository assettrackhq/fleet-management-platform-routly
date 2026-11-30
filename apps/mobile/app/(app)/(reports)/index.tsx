import { useIsFocused, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AttentionList, FleetTotals, useAttention } from '@/components/insights';
import {
  EventWidgets,
  PresetCatalogue,
  useWidgetTypes,
  WidgetTypeSheet,
} from '@/components/reports';
import { SettingsGroup, SettingsRow } from '@/components/settings';
import { Card, FilterChips, ScreenHeader, SectionLabel } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { usePeriodOptions } from '@/hooks';
import { type Period, previousRangeFor, rangeFor } from '@/lib/range';
import { SafeArea, ScrollView, Text, View } from '@/tw';

/**
 * What it all adds up to.
 *
 * This tab was Insights, which named a screen rather than a question: three
 * cards each holding one large number and a chevron, and a reader who still
 * had to open all three to find out whether anything was wrong.
 *
 * It is Reports now and it is built in three layers. What the period did,
 * against the one before it. What this fleet in particular is judged on — a
 * row of counts the reader chooses, because a refrigerated fleet and a hire
 * fleet do not watch the same things and the four figures hard-coded here
 * before were somebody's guess at both. And then the catalogue: fifteen
 * ready-made reports, the same ones the web app offers, each one a tap and a
 * period away from a table that can be sent on.
 *
 * One period governs the whole screen. Two periods on one screen is two
 * screens.
 */

export default function ReportsScreen() {
  const content = usePageContent();
  const { t } = useTranslation();
  const router = useRouter();
  const periodOptions = usePeriodOptions();
  const [period, setPeriod] = useState<Period>('week');
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // Native tabs mount every screen when the app starts, so without this the
  // aggregations behind this one ran on launch for a tab nobody had opened.
  const isFocused = useIsFocused();

  const range = useMemo(() => rangeFor(period), [period]);
  const before = useMemo(() => previousRangeFor(period), [period]);
  const attention = useAttention(range, isFocused);
  const { widgetTypes, setWidgetTypes } = useWidgetTypes();

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('reports.title')} />

      <View className="py-2">
        <FilterChips
          options={periodOptions}
          selected={period}
          onChange={setPeriod}
          label={t('reports.period')}
        />
      </View>

      <ScrollView className="flex-1" contentContainerStyle={content}>
        <FleetTotals range={range} before={before} period={period} isEnabled={isFocused} />

        <EventWidgets
          range={range}
          isEnabled={isFocused}
          widgetTypes={widgetTypes}
          onChoose={() => setIsPickerOpen(true)}
        />

        <SectionLabel>{t('insights.needsAttention')}</SectionLabel>
        <Card className="mb-4 overflow-hidden p-0">
          <AttentionList items={attention.items} isLoading={attention.isLoading} />
        </Card>

        <Text className="mb-1 px-4 text-callout font-semibold text-surface-900 dark:text-surface-100">
          {t('reports.catalogue')}
        </Text>
        <Text className="mb-3 px-4 text-footnote text-surface-500 dark:text-surface-400">
          {t('reports.catalogueHint')}
        </Text>
        <PresetCatalogue />

        <SettingsGroup>
          <SettingsRow
            icon="bookmark-outline"
            label={t('reports.openSaved')}
            onPress={() => router.push('/saved')}
          />
          <SettingsRow
            icon="water-outline"
            label={t('insights.openFuel')}
            onPress={() => router.push('/fuel')}
          />
          <SettingsRow
            icon="speedometer-outline"
            label={t('insights.openDriving')}
            onPress={() => router.push('/driving')}
            isLast
          />
        </SettingsGroup>
      </ScrollView>

      <WidgetTypeSheet
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        widgetTypes={widgetTypes}
        onChange={setWidgetTypes}
      />
    </SafeArea>
  );
}
