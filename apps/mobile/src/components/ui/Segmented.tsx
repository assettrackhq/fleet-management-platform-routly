import { useCallback } from 'react';
import { COMPACT_HIT_SLOP, useLayout } from '@/design/layout';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';

/**
 * Two or three views of the same thing.
 *
 * Distinct from `FilterChips` on purpose, and the distinction is not
 * decorative: chips narrow one list, a segment swaps which list you are
 * looking at. Giving them the same shape would teach the reader that tapping
 * either does the same kind of thing, and it does not. So this keeps the
 * platform's raised pill inside a track, and the chips keep their filled one.
 *
 * The pill is the selected cell's own background, not one absolutely positioned
 * view that slides between measured positions: the measurement that needs can
 * come back as zero, and the control then renders as a flat bar with one word
 * bolder than the other and nothing to say which half you are looking at. No
 * measuring, nothing to be wrong about, and the state is visible because it is
 * drawn where the state is.
 *
 * FleetSight's shape: a pill track with a single hairline, standing on the
 * card it sits in, and the selected segment a muted fill inside it with its
 * label in full ink while the others sit back in the secondary grey. The
 * difference between the two states is carried by the label as much as by the
 * fill, because a fill a few per cent off the card is what a phone in daylight
 * loses first.
 *
 * A minimum height rather than a height, because the label inside it is the
 * reader's size and not this file's: at 36 points fixed, Vehicles and Drivers
 * would be sliced through the middle the moment anybody turned their text up.
 *
 * And a column rather than a row once the text is scaled at all. Two segments
 * sharing a phone's width is 190 points each, which stops holding a word like
 * Vehicles several sizes before the accessibility range: it breaks after the
 * `e` and leaves a lone `s` on a second line, in the control that says which
 * half of the screen you are looking at.
 */

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  selected: T;
  onChange: (value: T) => void;
  label: string;
}

export function Segmented<T extends string>({
  options,
  selected,
  onChange,
  label,
}: SegmentedProps<T>) {
  const { isTextScaled } = useLayout();
  const handlePress = useCallback(
    (value: T) => {
      if (value === selected) return;
      haptics.selection();
      onChange(value);
    },
    [selected, onChange]
  );

  return (
    <View
      className={`border border-surface-200 bg-white p-[3px] dark:border-surface-750 dark:bg-surface-850 ${
        isTextScaled ? 'gap-[3px] rounded-card' : 'flex-row rounded-full'
      }`}
      accessibilityRole="tablist"
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const isSelected = option.value === selected;

        return (
          <Pressable
            key={option.value}
            className={`min-h-[34px] items-center justify-center px-3 py-1.5 ${
              isTextScaled ? 'w-full rounded-chip' : 'flex-1 rounded-full'
            } ${isSelected ? 'bg-surface-100 dark:bg-surface-800' : 'active:opacity-60'}`}
            onPress={() => handlePress(option.value)}
            hitSlop={COMPACT_HIT_SLOP}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
          >
            <Text
              className={`text-subhead font-medium ${
                isSelected
                  ? 'text-surface-900 dark:text-surface-100'
                  : 'text-surface-500 dark:text-surface-400'
              }`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
