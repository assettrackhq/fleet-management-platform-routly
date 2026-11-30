import { COMPACT_HIT_SLOP, useGutter } from '@/design/layout';
import * as haptics from '@/lib/haptics';
import { Pressable, ScrollView, Text, View } from '@/tw';

/**
 * A row of mutually exclusive filters.
 *
 * The trips screen had two of these and the alerts screen a third, each with
 * its own spelling of the same chip — one used `rounded-xl` and a filled
 * selection, another `rounded-lg` and a tinted border, so the same control
 * looked like two different ones a tab apart.
 *
 * FleetSight's filter pill: at rest it is the card with a hairline and its
 * label in the secondary grey; chosen, it is filled with ink — the same
 * near-black (near-white in dark) as the primary button — so which filter is
 * on reads from across the room. A status chip keeps its dot either way: on
 * ink the colour still says which status it is.
 *
 * The chip is a minimum height rather than a height. A chip whose height is
 * fixed clips its own label as soon as the reader's text is larger than the
 * one this file was written at, and the label is the whole control.
 */

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  /** A count shown after the label, for filters that are also a tally. */
  count?: number;
  /** A status colour drawn as a dot before the label. */
  dot?: string;
}

interface FilterChipsProps<T extends string> {
  options: ReadonlyArray<FilterOption<T>>;
  selected: T;
  onChange: (value: T) => void;
  /** Labels the row for screen readers, e.g. "Filter trips by period". */
  label: string;
}

export function FilterChips<T extends string>({
  options,
  selected,
  onChange,
  label,
}: FilterChipsProps<T>) {
  // A horizontal scroller cannot be capped the way the column below it is —
  // the cap would clip it — so it starts where the column starts instead.
  const gutter = useGutter();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 + gutter }}
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            key={option.value}
            className={`min-h-[34px] flex-row items-center rounded-full border px-3.5 py-1.5 active:opacity-70 ${
              isSelected
                ? 'border-surface-900 bg-surface-900 dark:border-surface-100 dark:bg-surface-100'
                : 'border-surface-200 bg-white dark:border-surface-750 dark:bg-surface-850'
            }`}
            onPress={() => {
              if (isSelected) return;
              haptics.selection();
              onChange(option.value);
            }}
            hitSlop={COMPACT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
          >
            {option.dot && (
              <View
                className="mr-1.5 h-2 w-2 rounded-full"
                style={{ backgroundColor: option.dot }}
              />
            )}
            <Text
              className={`text-subhead font-medium ${
                isSelected
                  ? 'text-white dark:text-surface-900'
                  : 'text-surface-600 dark:text-surface-300'
              }`}
            >
              {option.label}
            </Text>
            {option.count !== undefined && (
              <Text
                className={`ml-1.5 text-subhead tabular-nums ${
                  isSelected
                    ? 'text-surface-300 dark:text-surface-600'
                    : 'text-surface-500 dark:text-surface-400'
                }`}
              >
                {option.count}
              </Text>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
