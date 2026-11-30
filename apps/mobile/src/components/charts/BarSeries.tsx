import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartSkeleton } from '@/components/ui';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { statsFor, ticksFor } from './series';

/**
 * A series over a window, as bars that can be read.
 *
 * The sparkline this replaces was a shape and nothing else: no scale, no
 * labels, no way to find out what any point actually was. That is fine for a
 * thumbnail beside a figure and useless as the main chart on a screen someone
 * opened to ask a question, because every question here is about a particular
 * day.
 *
 * So: bars rather than a line, because these are daily totals and a line
 * between two days implies values in between that nobody measured. A mean line
 * across them, because "is this day unusual" is the question and the eye
 * cannot average twenty bars. The tallest bar names itself. And any bar can be
 * tapped, which puts its own date and value in the header — the cheapest
 * possible substitute for a value axis, and more precise than one.
 *
 * Plain views rather than SVG. These are rectangles, the layout engine already
 * draws rectangles, and each one being a real view is what makes it tappable
 * with no hit-testing arithmetic.
 */

export interface BarPoint {
  /** The axis tick — an initial, a number. Kept short enough to fit under a bar. */
  label: string;
  /** What the bar is called when it is the one being read. Falls back to `label`. */
  title?: string;
  value: number;
}

interface BarSeriesProps {
  data: BarPoint[];
  /** Turns a value into what the reader calls it — litres, kilometres, a count. */
  format: (value: number) => string;
  height?: number;
  /** Bars at or above this are drawn as a concern rather than as normal. */
  warnAbove?: number;
  /** Overrides the header when nothing is selected. */
  caption?: string;
  /**
   * Still arriving. Distinct from an empty series: "not enough data yet" is an
   * answer, and showing it before the request has come back is a wrong one.
   */
  isLoading?: boolean;
}

/** How many x labels a phone can carry before they collide. */
const MAX_LABELS = 7;

export function BarSeries({
  data,
  format,
  height = 132,
  warnAbove,
  caption,
  isLoading,
}: BarSeriesProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<number | null>(null);

  const stats = useMemo(() => statsFor(data), [data]);
  const ticks = useMemo(() => ticksFor(data.length, MAX_LABELS), [data.length]);

  if (isLoading) return <ChartSkeleton height={height} />;

  if (!stats || data.length < 2) {
    return (
      <View className="items-center justify-center" style={{ height }}>
        <Text className="text-footnote text-surface-500 dark:text-surface-400">
          {t('insights.notEnoughData')}
        </Text>
      </View>
    );
  }

  const { mean, peak, ceiling } = stats;
  const shown = selected ?? peak;
  const point = data[shown];

  return (
    <View>
      <View className="mb-2 flex-row items-baseline justify-between">
        <Text className="text-footnote text-surface-500 dark:text-surface-400" numberOfLines={1}>
          {selected === null
            ? `${caption ?? t('insights.busiest')} · ${point.title ?? point.label}`
            : (point.title ?? point.label)}
        </Text>
        <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
          {format(point.value)}
        </Text>
      </View>

      <View style={{ height }} className="relative">
        {/* The mean, so a bar can be read as above or below the usual. */}
        <View
          className="absolute inset-x-0 border-t border-dashed border-surface-400 dark:border-surface-700"
          style={{ bottom: (mean / ceiling) * height }}
          pointerEvents="none"
        />

        <View className="h-full flex-row items-end" style={{ gap: data.length > 40 ? 1 : 3 }}>
          {data.map((entry, index) => {
            const isSelected = index === shown;
            const isWarning = warnAbove !== undefined && entry.value >= warnAbove;

            return (
              <Pressable
                // biome-ignore lint/suspicious/noArrayIndexKey: labels repeat across a long range; position is the identity
                key={`${entry.label}-${index}`}
                className="h-full flex-1 justify-end"
                onPress={() => {
                  haptics.selection();
                  setSelected(index === selected ? null : index);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${entry.title ?? entry.label}, ${format(entry.value)}`}
                accessibilityState={{ selected: isSelected }}
              >
                <View
                  className={`w-full rounded-t-sm ${
                    isWarning
                      ? 'bg-danger-500'
                      : isSelected
                        ? 'bg-primary-600 dark:bg-primary-400'
                        : 'bg-primary-600/25 dark:bg-primary-400/30'
                  }`}
                  // A day with nothing in it still gets a sliver, or the gap
                  // reads as a day the tracker was off rather than as a zero.
                  style={{ height: Math.max(2, (entry.value / ceiling) * height) }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* One cell per label rather than per bar: at ninety days a bar is four
          points wide and a label centred in one is clipped by its neighbours. */}
      <View className="mt-1.5 flex-row" style={{ gap: data.length > 40 ? 1 : 3 }}>
        {ticks.map((tick) => (
          <View key={`tick-${tick.index}`} className="items-center" style={{ flex: tick.span }}>
            <Text className="text-caption text-surface-500 dark:text-surface-400" numberOfLines={1}>
              {data[tick.index].label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
