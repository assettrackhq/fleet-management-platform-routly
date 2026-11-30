import { useEffect } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { usePalette } from '@/design/usePalette';
import { Text, View } from '@/tw';
import {
  AnimatedView,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from '@/tw/animated';

/**
 * The shape of what is loading.
 *
 * A centred spinner tells someone that something is happening and nothing
 * about what; a block the size of the row that is coming lets them start
 * reading the layout before the data lands, and the list does not jump when it
 * does. The pulse is opacity rather than a moving gradient — one animated
 * value per block, and no gradient to move.
 *
 * Two views rather than one, and that is not decoration. NativeWind maps
 * `className` onto the `style` prop, which is the prop Reanimated is already
 * driving; a view given both ends up with only the animated one, so a skeleton
 * written as a single animated view had no size and no colour and drew nothing
 * at all. Every skeleton in the app was invisible. The outer view is sized and
 * clipped by its classes, the inner one is filled and faded by style alone,
 * and neither is asked to be both.
 */

interface SkeletonProps {
  /** Tailwind sizing for the block, e.g. `h-4 w-24`. */
  className?: string;
  /** For a size that is computed rather than named — a bar in a chart. */
  style?: ViewStyle;
}

export function Skeleton({ className, style: sizing }: SkeletonProps) {
  const palette = usePalette();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 850 }), -1, true);
  }, [opacity]);

  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View
      className={['overflow-hidden rounded-chip', className].filter(Boolean).join(' ')}
      style={sizing}
    >
      <AnimatedView
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.skeleton }, pulse]}
      />
    </View>
  );
}

interface CardSkeletonProps {
  /** How many body lines to draw under the header. */
  lines?: number;
}

/**
 * A stand-in for one card in a list. The fleet, trip and alert cards all open
 * with a square glyph beside two lines of text, so one shape covers them.
 */
export function CardSkeleton({ lines = 2 }: CardSkeletonProps) {
  return (
    <View className="mb-3 rounded-card border border-surface-200 bg-white p-4 dark:border-surface-750 dark:bg-surface-850">
      <View className="flex-row items-center">
        <Skeleton className="mr-3 h-10 w-10 rounded-chip" />
        <View className="flex-1">
          <Skeleton className="mb-2 h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </View>
      </View>
      {Array.from({ length: lines }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholders, never reordered
        <Skeleton key={index} className={`mt-3 h-3 ${index % 2 === 0 ? 'w-full' : 'w-2/3'}`} />
      ))}
    </View>
  );
}

/** A list's worth of them. */
export function CardSkeletonList({ count = 4, lines = 2 }: { count?: number; lines?: number }) {
  return (
    <View className="pt-2">
      {Array.from({ length: count }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholders, never reordered
        <CardSkeleton key={index} lines={lines} />
      ))}
    </View>
  );
}

/**
 * A stand-in for a chart.
 *
 * The heights are fixed rather than random: a skeleton that draws a different
 * shape on every render reads as data arriving and being replaced, which is
 * the one thing it is not. They rise and fall so the block is legible as a
 * chart and not as a loading bar.
 */
const BAR_HEIGHTS = [0.45, 0.7, 0.35, 0.9, 0.55, 0.75, 0.4];

export function ChartSkeleton({ height = 132 }: { height?: number }) {
  return (
    <View>
      <View className="mb-2 flex-row items-baseline justify-between">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-4 w-16" />
      </View>
      <View className="flex-row items-end" style={{ height, gap: 3 }}>
        {BAR_HEIGHTS.map((fraction, index) => (
          <Skeleton
            // biome-ignore lint/suspicious/noArrayIndexKey: a constant table, never reordered
            key={index}
            className="flex-1 rounded-b-none"
            style={{ height: Math.round(height * fraction) }}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * A stand-in for the rows inside a card — a glyph, a line and a shorter one
 * under it. Distinct from `CardSkeleton`, which stands in for a whole card
 * with its own margin; these sit in a card that is already there.
 */
export function RowsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholders, never reordered
          key={index}
          className={`min-h-[56px] flex-row items-center px-4 py-3 ${
            index === count - 1 ? '' : 'border-b border-surface-200 dark:border-surface-750'
          }`}
        >
          <Skeleton className="mr-3 h-8 w-8 rounded-chip" />
          <View className="flex-1">
            <Skeleton className="mb-1.5 h-3.5 w-2/3" />
            <Skeleton className="h-3 w-2/5" />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * What a list shows when it has nothing yet — loading skeletons, or the reason
 * there is nothing. Every list in the app was spelling this out itself, each
 * one reaching for a centred spinner.
 */
export function ListPlaceholder({
  isLoading,
  message,
  lines = 2,
  count = 4,
}: {
  isLoading?: boolean;
  message: string;
  lines?: number;
  count?: number;
}) {
  if (isLoading) return <CardSkeletonList count={count} lines={lines} />;

  return (
    <View className="items-center py-12">
      <Text className="text-callout text-surface-500 dark:text-surface-400">{message}</Text>
    </View>
  );
}
