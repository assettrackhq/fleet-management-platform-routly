import Ionicons from '@expo/vector-icons/Ionicons';
import { usePalette } from '@/design/usePalette';
import i18n from '@/i18n';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { type DrivingLevel, type SeverityLevel, scoreLevelColor } from '@/types';

/**
 * One line of a ranking.
 *
 * The position is printed because a ranking that only sorts makes the reader
 * count. The score keeps its band colour — the same green, amber and red the
 * API grades with — so a row can be placed without reading the number. A row
 * with no trips in the window is grey and shows a dash: it is unscored, which
 * is a different thing from scoring badly.
 */

interface RankRowProps {
  position: number;
  label: string;
  detail?: string;
  score: number | null;
  level: SeverityLevel | DrivingLevel | null;
  onPress?: () => void;
  isLast?: boolean;
}

export function RankRow({ position, label, detail, score, level, onPress, isLast }: RankRowProps) {
  const palette = usePalette();
  const color = scoreLevelColor(level, palette);

  return (
    <Pressable
      onPress={
        onPress &&
        (() => {
          haptics.selection();
          onPress();
        })
      }
      className="active:bg-surface-100 dark:active:bg-surface-800"
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={
        score === null
          ? `${position}. ${label}, not scored`
          : `${position}. ${label}, score ${Math.round(score)}`
      }
    >
      <View
        className={`min-h-[56px] flex-row items-center px-4 py-3 ${
          isLast ? '' : 'border-b border-surface-200 dark:border-surface-750'
        }`}
      >
        <Text className="w-6 text-subhead font-semibold text-surface-400 dark:text-surface-400">
          {position}
        </Text>

        <View className="flex-1 pr-3">
          <Text className="text-body text-surface-900 dark:text-surface-100" numberOfLines={1}>
            {label}
          </Text>
          {detail && (
            <Text
              className="text-footnote text-surface-500 dark:text-surface-400"
              numberOfLines={1}
            >
              {detail}
            </Text>
          )}
        </View>

        <View
          className="min-w-[44px] items-center rounded-full px-2.5 py-1"
          style={{ backgroundColor: `${color}22` }}
        >
          <Text className="text-subhead font-semibold" style={{ color }}>
            {score === null ? i18n.t('common.notAvailable') : Math.round(score)}
          </Text>
        </View>

        {onPress && (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={palette.textFaint}
            style={{ marginLeft: 6 }}
          />
        )}
      </View>
    </Pressable>
  );
}
