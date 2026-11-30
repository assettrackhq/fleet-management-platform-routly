import { forwardRef } from 'react';
import type { View as RNView } from 'react-native';
import { Pressable, type PressableProps, View, type ViewProps } from '@/tw';

/**
 * The surface most of the app's content sits on.
 *
 * FleetSight's card: white on the grey page, the dark card on the near-black
 * one, a single hairline round it and the faintest shadow under it. The
 * hairline is what carries the edge — in dark mode a shadow is black on
 * near-black and says nothing, so a card that relied on one had no edge at all
 * there, and the two themes were not the same design.
 *
 * `elevated` is for something that floats over other content rather than
 * sitting in the column; `outlined` drops the shadow for a card inside a card.
 */

type CardVariant = 'default' | 'elevated' | 'outlined';

const BASE =
  'rounded-card border border-surface-200 bg-white p-4 dark:border-surface-750 dark:bg-surface-850';

const VARIANTS: Record<CardVariant, string> = {
  default: `${BASE} shadow-sm shadow-black/5 dark:shadow-none`,
  elevated: `${BASE} shadow-md shadow-black/10 dark:shadow-black/40`,
  outlined: BASE,
};

const PRESSED = 'active:bg-surface-50 dark:active:bg-surface-800';

const join = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(' ');

export interface CardProps extends ViewProps {
  variant?: CardVariant;
}

export const Card = forwardRef<RNView, CardProps>(
  ({ variant = 'default', className, children, ...props }, ref) => (
    <View ref={ref} className={join(VARIANTS[variant], className)} {...props}>
      {children}
    </View>
  )
);

Card.displayName = 'Card';

export interface PressableCardProps extends Omit<PressableProps, 'children'> {
  variant?: CardVariant;
  children?: React.ReactNode;
}

export const PressableCard = forwardRef<RNView, PressableCardProps>(
  ({ variant = 'default', className, children, ...props }, ref) => (
    <Pressable
      ref={ref}
      // Before the spread, so a caller that is really opening a sheet or
      // toggling something can say so.
      accessibilityRole="button"
      className={join(VARIANTS[variant], PRESSED, className)}
      {...props}
    >
      {children}
    </Pressable>
  )
);

PressableCard.displayName = 'PressableCard';
