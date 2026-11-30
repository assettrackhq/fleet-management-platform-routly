import { Text } from '@/tw';

/**
 * The word above a card, naming what the card holds.
 *
 * Four screens wrote this out by hand and no two agreed: three at footnote size
 * with the wide tracking, the settings screen a step smaller with the wider
 * one, and all four inset by four points — which lines up with nothing. A card
 * starts at the screen's own margin and its text sixteen points further in, so
 * a label that sits between the two reads as a fourth margin rather than as the
 * heading of what follows. It belongs over the text it introduces.
 */

interface SectionLabelProps {
  children: string;
  /** Extra spacing for a label that follows something rather than opening a screen. */
  className?: string;
}

export function SectionLabel({ children, className = '' }: SectionLabelProps) {
  return (
    <Text
      className={`mb-2 px-4 text-footnote font-medium uppercase tracking-wide text-surface-500 dark:text-surface-400 ${className}`}
    >
      {children}
    </Text>
  );
}
