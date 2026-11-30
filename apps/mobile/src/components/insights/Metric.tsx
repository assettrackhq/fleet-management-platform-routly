import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui';
import { STAT_WIDTH } from '@/design/grid';
import { useLayout } from '@/design/layout';
import i18n from '@/i18n';
import { Text, View } from '@/tw';
import { Delta } from './Delta';

/**
 * One figure, at the size a figure is worth.
 *
 * The tiles this replaces set every number in display type inside its own
 * card, so four of them filled a screen and `126,277 PLN` wrapped onto three
 * lines. A reporting figure is read, not admired: the label above it and the
 * comparison beside it are what make it mean anything, and all three fit on
 * two lines at text sizes.
 *
 * `value` is pre-formatted by the caller, because whether a number is litres
 * or miles is a question about the reader's settings, not about this.
 */

interface MetricProps {
  /** Absent only in a skeleton, where the label is a block like the value. */
  label?: string;
  value?: string;
  /** Compared against the same figure over the period before this one. */
  current?: number | null;
  previous?: number | null;
  higherIsBetter?: boolean;
  /** A second line under the value — a rate, a count, a qualifier. */
  detail?: string;
  /** Draws the figure as a concern. */
  isAlarming?: boolean;
  isLoading?: boolean;
}

export function Metric({
  label,
  value,
  current,
  previous,
  higherIsBetter,
  detail,
  isAlarming,
  isLoading,
}: MetricProps) {
  const { isTextScaled } = useLayout();

  return (
    <View>
      {label === undefined ? (
        <Skeleton className="h-3 w-16" />
      ) : (
        <Text
          className="text-caption font-medium uppercase tracking-wide text-surface-500 dark:text-surface-400"
          // Truncating a word like DISTANCE to DISTA… costs the reader the
          // label, and the reader who turned the text up is the one who can
          // least afford to guess at it. A second line is cheaper.
          numberOfLines={isTextScaled ? 2 : 1}
        >
          {label}
        </Text>
      )}

      {isLoading ? (
        <Skeleton className="mt-1.5 h-6 w-20" />
      ) : (
        <View className={`mt-0.5 ${isTextScaled ? 'items-start' : 'flex-row items-center'}`}>
          <Text
            className={`shrink text-headline font-semibold ${
              isAlarming
                ? 'text-danger-600 dark:text-danger-400'
                : 'text-surface-900 dark:text-surface-100'
            }`}
            // At text size L the chip sits beside the figure, and
            // `1,533,945 PLN` beside its change is wider than half a phone —
            // so the figure shrinks to fit rather than pushing the chip onto
            // the column next to it.
            //
            // Scaled up there is no room to shrink into. iOS took the shrink
            // to its floor and drew 18,686 L at a tenth of the size of the
            // label above it: the figure, the one thing on the card anybody
            // came for, ended up the smallest text on the screen while every
            // word around it grew. Scaled up the chip goes underneath and the
            // figure gets the whole column at the size it was asked for.
            numberOfLines={isTextScaled ? 2 : 1}
            adjustsFontSizeToFit={!isTextScaled}
            minimumFontScale={0.7}
          >
            {value ?? i18n.t('common.notAvailable')}
          </Text>
          <View className={isTextScaled ? 'mt-1' : 'ml-1.5 shrink-0'}>
            <Delta current={current} previous={previous} higherIsBetter={higherIsBetter} />
          </View>
        </View>
      )}

      {detail && !isLoading && (
        <Text
          className="text-caption text-surface-500 dark:text-surface-400"
          numberOfLines={isTextScaled ? 2 : 1}
        >
          {detail}
        </Text>
      )}
    </View>
  );
}

/**
 * A row of them, wrapping.
 *
 * Two across on a phone, four where the row is wide enough, and one once the
 * reader's text size has taken a column below what a figure needs — the same
 * question `useLayout` answers everywhere else. The children are laid out here
 * rather than each sizing itself, so a `Metric` stays usable on its own.
 */
export function MetricGrid({ children }: { children: ReactNode[] }) {
  const { statColumns } = useLayout();
  const width = STAT_WIDTH[statColumns];

  return (
    // The row cancels its own gutter in both directions: the cells carry a
    // bottom margin so that a second row clears the first, and left in place it
    // became extra padding under the last row — a card with sixteen points of
    // air above its figures and twenty-eight below.
    <View className="-mx-2 -mb-3 flex-row flex-wrap">
      {children.filter(Boolean).map((child, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: slots in a static layout; the children carry no identity of their own
        <View key={index} className={`mb-3 px-2 ${width}`}>
          {child}
        </View>
      ))}
    </View>
  );
}
