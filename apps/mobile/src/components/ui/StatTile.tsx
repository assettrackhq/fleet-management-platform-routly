import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { STAT_WIDTH } from '@/design/grid';
import { useLayout } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { Text, View } from '@/tw';

/**
 * A labelled figure in a tile — a muted well inside the card it sits in, the
 * way FleetSight sets a row of metrics, with the figure in tabular digits so a
 * refresh does not make the row jitter.
 *
 * The vehicle screen and the trips screen each had their own copy of this.
 *
 * Half-width on a phone. Four across the row where the row is wide enough,
 * because two tiles side by side on a tablet leave the other half of it empty
 * and make each figure look like it is worth twice what it is. One across once
 * the reader's text size has taken half a phone below what a figure needs.
 */

/**
 * A row of them, wrapping.
 *
 * Five screens each wrote this wrapper out, and all five cancelled the tiles'
 * side gutter and none their bottom one, so every card holding figures carried
 * eight points more air under the last row than over the first.
 */
export function StatRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`-mx-1 -mb-2 flex-row flex-wrap ${className}`}>{children}</View>;
}

interface StatTileProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  /** Draws attention — a speeding count above zero, say. */
  highlight?: boolean;
}

export function StatTile({ icon, label, value, highlight }: StatTileProps) {
  const { statColumns, isTextScaled } = useLayout();
  const palette = usePalette();

  return (
    <View className={`mb-2 px-1 ${STAT_WIDTH[statColumns]}`}>
      <View className="rounded-card bg-surface-100 p-3 dark:bg-surface-800">
        <View className="mb-1 flex-row items-center">
          <Ionicons
            name={icon}
            size={16}
            color={highlight ? palette.danger : palette.textSecondary}
          />
          <Text
            className="ml-1.5 flex-1 text-caption text-surface-500 dark:text-surface-400"
            numberOfLines={isTextScaled ? 2 : 1}
          >
            {label}
          </Text>
        </View>
        <Text
          className={`text-headline font-semibold tabular-nums ${
            highlight
              ? 'text-danger-600 dark:text-danger-400'
              : 'text-surface-900 dark:text-surface-100'
          }`}
          // A total is one number: `126,297 PLN` broken over three lines is
          // three numbers as far as the eye is concerned. Scaled up there is
          // nothing to shrink into — the tile is already as wide as the row —
          // and shrinking anyway draws the figure smaller than the label above
          // it, so it wraps once instead. See `Metric`, which had it worse.
          numberOfLines={isTextScaled ? 2 : 1}
          adjustsFontSizeToFit={!isTextScaled}
          minimumFontScale={0.75}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}
