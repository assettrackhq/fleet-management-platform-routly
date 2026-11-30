import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Card, GlyphTile, SectionLabel } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';

/**
 * The grouped rows a settings screen is made of.
 *
 * Building these inline from an array of objects lets rows silently do
 * nothing: an `onPress` of `() => {}` looks the same in that array as a real one. A row here says what it is — it opens
 * something, or it shows a value — and one that does neither is visibly a row
 * with nothing attached.
 */

/** The heading is optional: a group of links needs no word above it. */
export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="mb-6">
      {title && <SectionLabel>{title}</SectionLabel>}
      <Card className="overflow-hidden p-0">{children}</Card>
    </View>
  );
}

interface SettingsRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** The current setting, shown on the right where a value belongs. */
  value?: string;
  /** Explanatory second line under the label. */
  description?: string;
  onPress?: () => void;
  isLast?: boolean;
}

export function SettingsRow({
  icon,
  label,
  value,
  description,
  onPress,
  isLast,
}: SettingsRowProps) {
  const palette = usePalette();
  const content = (
    <View
      className={`min-h-[56px] flex-row items-center px-4 py-3 ${
        isLast ? '' : 'border-b border-surface-200 dark:border-surface-750'
      }`}
    >
      <GlyphTile icon={icon} size="md" className="mr-3" />
      <View className="flex-1">
        <Text className="text-body text-surface-900 dark:text-surface-100">{label}</Text>
        {description && (
          <Text className="text-footnote text-surface-500 dark:text-surface-400">
            {description}
          </Text>
        )}
      </View>
      {value && (
        <Text className="ml-2 text-subhead text-surface-500 dark:text-surface-400">{value}</Text>
      )}
      {onPress && (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={palette.textFaint}
          style={{ marginLeft: 6 }}
        />
      )}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      className="active:bg-surface-100 dark:active:bg-surface-800"
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      {content}
    </Pressable>
  );
}
