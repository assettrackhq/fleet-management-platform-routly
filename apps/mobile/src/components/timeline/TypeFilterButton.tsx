import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { COMPACT_HIT_SLOP, useGutter } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { eventLabel } from '@/lib/event';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { TRIPS } from './families';

/**
 * The control that opens the type picker, and says what it is set to.
 *
 * A chip rather than a header button, so it reads as one more filter in the
 * row above the list. It states the selection rather than the control — "All
 * events", or the single type, or how many — because a filter whose label
 * never changes is a filter people forget they left on.
 */

interface TypeFilterButtonProps {
  selected: ReadonlySet<string>;
  onPress: () => void;
}

export function TypeFilterButton({ selected, onPress }: TypeFilterButtonProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const gutter = useGutter();

  const isFiltered = selected.size > 0;
  const [only] = selected;
  const label = !isFiltered
    ? t('timeline.allEvents')
    : selected.size === 1
      ? only === TRIPS
        ? t('timeline.families.trips')
        : eventLabel(only)
      : t('timeline.typesChosen', { count: selected.size });

  return (
    <View style={{ paddingHorizontal: 16 + gutter }}>
      <Pressable
        className={`min-h-[34px] flex-row items-center self-start rounded-full border px-3.5 py-1.5 active:opacity-70 ${
          isFiltered
            ? 'border-surface-900 bg-surface-900 dark:border-surface-100 dark:bg-surface-100'
            : 'border-surface-200 bg-white dark:border-surface-750 dark:bg-surface-850'
        }`}
        onPress={() => {
          haptics.selection();
          onPress();
        }}
        hitSlop={COMPACT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={t('timeline.filterByType')}
        accessibilityValue={{ text: label }}
      >
        <Text
          className={`mr-1.5 text-subhead font-medium ${
            isFiltered
              ? 'text-white dark:text-surface-900'
              : 'text-surface-600 dark:text-surface-300'
          }`}
        >
          {label}
        </Text>
        <Ionicons
          name="chevron-down"
          size={14}
          color={isFiltered ? palette.onInk : palette.textSecondary}
        />
      </Pressable>
    </View>
  );
}
