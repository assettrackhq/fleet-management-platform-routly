import Ionicons from '@expo/vector-icons/Ionicons';
import { type Tone, toneStyle } from '@/design/tone';
import { usePalette } from '@/design/usePalette';
import { View } from '@/tw';

/**
 * The tinted square a row opens with.
 *
 * Six rows drew this by hand — alerts, events, fuel events, zone visits, the
 * attention list and the settings list — and in doing so disagreed about it
 * four ways. The dark tint was `danger-900/30` in two of them and
 * `danger-500/15` in three; the glyph was `palette.danger` in two and
 * `palette.danger` in three, which are two different reds for one meaning; and
 * the neutral square was `surface-800` in one place and `surface-900` in
 * another. None of that was a decision anybody made — it is what happens when
 * the same six lines are typed six times.
 *
 * The size steps exist because the rows really are different weights: a card's
 * row carries a 40pt tile, a list inside a card carries 32.
 */

const SIZES = {
  sm: { box: 'h-8 w-8 rounded-chip', glyph: 16 },
  md: { box: 'h-9 w-9 rounded-chip', glyph: 18 },
  lg: { box: 'h-10 w-10 rounded-card', glyph: 19 },
} as const;

interface GlyphTileProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** How urgent the row is. Anything unknown draws neutral. */
  tone?: Tone | string;
  size?: keyof typeof SIZES;
  /** Spacing, which belongs to the row rather than to the tile. */
  className?: string;
}

export function GlyphTile({ icon, tone, size = 'lg', className }: GlyphTileProps) {
  const { box, glyph } = SIZES[size];
  const palette = usePalette();
  const { surface, icon: glyphColor } = toneStyle(tone);
  const color = palette[glyphColor];

  return (
    <View
      className={['items-center justify-center', box, surface, className].filter(Boolean).join(' ')}
    >
      <Ionicons name={icon} size={glyph} color={color} />
    </View>
  );
}
