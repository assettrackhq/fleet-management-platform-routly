import { useTranslation } from 'react-i18next';
import { ScoreRing } from '@/components/charts';
import { usePalette } from '@/design/usePalette';
import { Text, View } from '@/tw';
import { type DrivingLevel, type SeverityLevel, scoreLevelColor } from '@/types';
import { Delta } from './Delta';

/**
 * The fleet's driving score, and what it is doing.
 *
 * The ring is not a 120-point one centred in a card of its own, with the
 * period underneath: that is a third of the screen for one two-digit number. The ring
 * earns its place — a score out of a hundred is a proportion and a proportion
 * is a shape — but not at that size and not alone. Beside it: the band it
 * falls in, what it did against the period before, and how many trips it is an
 * average of, which is what says whether to believe it.
 */

interface ScoreSummaryProps {
  score: number | null;
  level: SeverityLevel | DrivingLevel | null;
  /** The band in words — the API sends a slug, not something to print. */
  levelLabel: string;
  /** The two halves of the window, when the score comes with a trend. */
  trend?: { first: number | null; second: number | null } | null;
  tripCount: number;
  /** The period in words, e.g. "over 7 days". */
  period: string;
}

export function ScoreSummary({
  score,
  level,
  levelLabel,
  trend,
  tripCount,
  period,
}: ScoreSummaryProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const first = trend?.first ?? null;
  const second = trend?.second ?? null;

  return (
    <View className="flex-row items-center">
      <ScoreRing score={score} color={scoreLevelColor(level, palette)} size={76} />

      <View className="ml-4 flex-1">
        <View className="flex-row items-center">
          <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
            {levelLabel}
          </Text>
          <View className="ml-2">
            <Delta current={second} previous={first} higherIsBetter />
          </View>
        </View>

        <Text className="mt-0.5 text-subhead text-surface-500 dark:text-surface-400">
          {t('common.trip', { count: tripCount })} {period}
        </Text>

        {/* Only when it moved: "was 88" under an unchanged 88 is noise. */}
        {first != null && second != null && Math.round(first) !== Math.round(second) && (
          <Text className="mt-0.5 text-caption text-surface-500 dark:text-surface-400">
            {t('driving.wasBefore', { score: Math.round(first) })}
          </Text>
        )}
      </View>
    </View>
  );
}
