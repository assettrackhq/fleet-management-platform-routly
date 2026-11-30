import { useTranslation } from 'react-i18next';
import { Text, View } from '@/tw';

/**
 * What pulled a score down, ranked.
 *
 * Each component is scored out of a hundred like the total, so the bars share
 * one scale and can be compared down the column. They are sorted worst first,
 * because the only actionable part of a score is its weakest component and
 * making someone scan for it wastes the ranking.
 *
 * Two things the earlier version left out. A bar was green or red against one
 * threshold, which said a 79 and a 41 had the same problem; they are drawn in
 * the same three bands the fleet score itself is graded in. And there was
 * nothing to compare a bar against — a mark at the target says how far off it
 * is, which is the number anyone acting on this actually needs.
 *
 * Plain views rather than SVG: these are rectangles, and a rectangle is
 * something the layout engine already draws.
 */

interface ComponentBarsProps {
  items: Array<{ key: string; label: string; value: number }>;
  /**
   * Where good starts. The mark is drawn here. Null hides the mark and the
   * gap text — for shares there is no target, only a ranking.
   */
  target?: number | null;
  /**
   * Worst first either way: ascending for scores, where the lowest is the
   * problem, descending for cost shares, where the biggest slice is.
   */
  order?: 'asc' | 'desc';
  /** What the number beside a bar is called — a score, a share. */
  format?: (value: number) => string;
}

const band = (value: number) =>
  value >= 80
    ? { bar: 'bg-success-500', text: 'text-success-600 dark:text-success-400' }
    : value >= 60
      ? { bar: 'bg-warning-500', text: 'text-warning-600 dark:text-warning-400' }
      : { bar: 'bg-danger-500', text: 'text-danger-600 dark:text-danger-400' };

export function ComponentBars({
  items,
  target = 80,
  order = 'asc',
  format = (value) => String(Math.round(value)),
}: ComponentBarsProps) {
  const { t } = useTranslation();
  const sorted = [...items].sort((a, b) =>
    order === 'desc' ? b.value - a.value : a.value - b.value
  );

  return (
    <View>
      {sorted.map(({ key, label, value }, index) => {
        const colours = band(value);
        const width = `${Math.max(2, Math.min(100, value))}%` as const;
        const gap = target === null ? 0 : Math.round(target - value);

        return (
          <View key={key} className={index === sorted.length - 1 ? '' : 'mb-2.5'}>
            <View className="mb-1 flex-row items-baseline justify-between">
              <Text className="text-subhead text-surface-700 dark:text-surface-300">{label}</Text>
              <View className="flex-row items-baseline">
                {gap > 0 && (
                  <Text className="mr-1.5 text-caption text-surface-500 dark:text-surface-400">
                    {t('driving.shortOfTarget', { count: gap })}
                  </Text>
                )}
                <Text className={`text-subhead font-semibold ${colours.text}`}>
                  {format(value)}
                </Text>
              </View>
            </View>

            <View className="h-2 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
              <View className={`h-full rounded-full ${colours.bar}`} style={{ width }} />
              {/* Where the bar is trying to get to. */}
              {target !== null && (
                <View
                  className="absolute top-0 h-full w-0.5 bg-surface-500/60 dark:bg-surface-300/50"
                  style={{ left: `${target}%` }}
                />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
