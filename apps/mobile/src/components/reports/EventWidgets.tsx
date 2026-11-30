import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { EVENT_ICONS } from '@/components/events';
import { TRIPS } from '@/components/timeline';
import { Card, StatRow, StatTile } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { eventLabel } from '@/lib/event';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { useEventCounts } from './useEventCounts';

/**
 * How often each thing the reader cares about happened.
 *
 * The figures on this screen are not four fixed ones — fuel, distance, a
 * driving score and fuel losses — chosen by whoever wrote the screen. They are
 * reasonable figures and they are not everybody's: a refrigerated fleet counts
 * door-open zone events, a hire fleet counts driver changes, and neither would
 * have any way to put theirs on the screen.
 *
 * So the grid is the reader's. The picker is the timeline's, unchanged —
 * "which kinds of thing" is one question and deserves one control, learned
 * once. It is opened from here and drawn elsewhere: see `WidgetTypeSheet`.
 *
 * Alarming rather than merely counted: a count of something that should not
 * happen is drawn in the danger colour when it is above zero, which is the
 * difference between a dashboard and a list of numbers.
 */

/** Counts that are bad news at any value above nothing. */
const ALARMING = new Set([
  'FUEL_DRAIN',
  'LOW_FUEL',
  'SPEEDING_START',
  'SPEEDING_END',
  'GEOFENCE_SPEEDING',
  'HARSH_ACCELERATION',
  'HARSH_BRAKING',
  'HARSH_CORNERING',
  'GEOFENCE_DWELL_MAX',
]);

interface EventWidgetsProps {
  range: { from: string; to: string };
  isEnabled?: boolean;
  /** The counts to show. Owned by the screen, not the store — see `useWidgetTypes`. */
  widgetTypes: string[];
  /** Opens the picker, which the screen draws outside its scroll view. */
  onChoose: () => void;
}

export function EventWidgets({
  range,
  isEnabled = true,
  widgetTypes,
  onChoose,
}: EventWidgetsProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  const { counts, isLoading } = useEventCounts(widgetTypes, range, isEnabled);

  return (
    <Card className="mb-4">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
          {t('reports.widgets')}
        </Text>
        <Pressable
          className="min-h-[44px] flex-row items-center justify-center px-2 active:opacity-60"
          onPress={() => {
            haptics.selection();
            onChoose();
          }}
          accessibilityRole="button"
          accessibilityLabel={t('reports.chooseWidgets')}
        >
          <Text className="mr-1 text-subhead font-medium text-primary-600 dark:text-primary-400">
            {t('reports.choose')}
          </Text>
          <Ionicons name="options-outline" size={16} color={palette.accent} />
        </Pressable>
      </View>

      {widgetTypes.length === 0 ? (
        <Text className="py-3 text-subhead text-surface-500 dark:text-surface-400">
          {t('reports.noWidgets')}
        </Text>
      ) : (
        // `StatTile` sizes itself from the same grid every other row of
        // figures uses, so the row only has to cancel its gutter.
        <StatRow>
          {widgetTypes.map((type) => (
            <StatTile
              key={type}
              icon={type === TRIPS ? 'navigate' : (EVENT_ICONS[type] ?? 'alert-circle')}
              label={type === TRIPS ? t('timeline.families.trips') : eventLabel(type)}
              value={
                isLoading && counts[type] === undefined
                  ? t('common.notAvailable')
                  : String(counts[type] ?? 0)
              }
              highlight={ALARMING.has(type) && (counts[type] ?? 0) > 0}
            />
          ))}
        </StatRow>
      )}
    </Card>
  );
}
