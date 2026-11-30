import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COMPACT_HIT_SLOP, useGutter } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';

/**
 * The top of a screen.
 *
 * Every stack in this app had native headers switched on while each screen
 * also drew its own title underneath, so "Fleet", "Trips" and "Alerts" each
 * appeared twice with a stray safe-area inset between them. The native headers
 * are off now and this is the one that renders — which also means the fleet
 * map can run to the top of the display with the controls floating over it,
 * something a stack header cannot do.
 *
 * A screen with a back arrow gets the compact title; a tab's root screen gets
 * the large one. That is a rule rather than a prop so the two cannot drift.
 */

interface ScreenHeaderProps {
  /** Omitted on the map screen, where the map is the content and a title
   *  floating over it would only be something to read around. */
  title?: string;
  /** Shown under the title on large headers — a count, a status. */
  subtitle?: string;
  /** Renders a back arrow. Its absence is what makes a header a root header. */
  onBack?: () => void;
  /** Buttons on the right, usually `HeaderButton`s. */
  right?: ReactNode;
  /** Lays the header over the content and applies its own top inset. */
  floating?: boolean;
}

export function ScreenHeader({ title, subtitle, onBack, right, floating }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const palette = usePalette();
  // A floating header belongs to the map underneath it, which runs to the
  // edges; one above a column starts where the column starts.
  const gutter = useGutter();
  const isCompact = Boolean(onBack);

  return (
    <View
      className={
        floating
          ? 'absolute inset-x-0 top-0 z-10 flex-row items-center justify-between px-4 pb-3'
          : 'flex-row items-center justify-between px-4 pb-2 pt-1'
      }
      style={floating ? { paddingTop: insets.top + 4 } : { paddingHorizontal: 16 + gutter }}
      pointerEvents="box-none"
    >
      <View className="flex-1 flex-row items-start" pointerEvents="box-none">
        {onBack && (
          <Pressable
            className="-ml-2 mr-1 h-9 w-11 items-center justify-center rounded-full active:bg-surface-200 dark:active:bg-surface-800"
            onPress={() => {
              haptics.selection();
              onBack();
            }}
            // 36 points tall so the chevron lines up with the title beside it
            // rather than sitting below its first line; 44 to a finger.
            hitSlop={COMPACT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={26} color={palette.text} />
          </Pressable>
        )}
        <View className="flex-1">
          {title ? (
            <Text
              className={`text-surface-900 dark:text-surface-100 ${
                isCompact ? 'text-headline font-semibold' : 'text-title font-semibold'
              }`}
              numberOfLines={1}
            >
              {title}
            </Text>
          ) : null}
          {subtitle && (
            <Text className="text-footnote text-surface-500 dark:text-surface-400">{subtitle}</Text>
          )}
        </View>
      </View>

      {right && <View className="flex-row items-center gap-2">{right}</View>}
    </View>
  );
}

interface HeaderButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  /** Sits over a map, so it needs its own opaque backing. */
  floating?: boolean;
  /** Draws the unread pip. */
  badged?: boolean;
}

/**
 * A 44pt round icon button, the size a finger actually needs.
 *
 * The card with a hairline, as FleetSight draws its map controls, and the glyph
 * in ink rather than the accent: these act on the screen, they do not lead
 * anywhere, and a row of blue icons over a map was the loudest thing on it.
 * Floating over the map it also takes the floating shadow, which is what
 * separates it from the streets underneath.
 */
export function HeaderButton({ icon, label, onPress, floating, badged }: HeaderButtonProps) {
  const palette = usePalette();

  return (
    <Pressable
      className={`h-11 w-11 items-center justify-center rounded-full border border-surface-200 bg-white active:opacity-70 dark:border-surface-750 dark:bg-surface-850 ${
        floating ? 'shadow-md shadow-black/10 dark:shadow-black/40' : ''
      }`}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={19} color={palette.text} />
      {badged && (
        <View className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-danger-600 dark:border-surface-850 dark:bg-danger-400" />
      )}
    </Pressable>
  );
}
