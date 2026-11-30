import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The coloured icon tile that heads a metric card in FleetSight: a 32px
 * square, the glyph in the tone's on-colour (light in light mode, dark in dark
 * mode, where the tones turn light), or dark on the muted ground when the
 * figure carries no judgement.
 */
export type TileTone = 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'accent';

const TONE: Record<TileTone, string> = {
  neutral: 'bg-muted text-foreground',
  info: 'bg-info text-info-foreground',
  success: 'bg-success text-success-foreground',
  warning: 'bg-warning text-warning-foreground',
  error: 'bg-error text-error-foreground',
  accent: 'bg-accent text-accent-foreground',
};

interface TileProps {
  tone?: TileTone;
  children: ReactNode;
}

export function Tile({ tone = 'neutral', children }: TileProps) {
  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4',
        TONE[tone]
      )}
    >
      {children}
    </span>
  );
}
