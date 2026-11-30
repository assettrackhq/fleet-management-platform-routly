import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GlyphTile, RowsSkeleton } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import type { AttentionItem } from './attention';

/**
 * The exceptions, as rows that go somewhere.
 *
 * Every row is a thing that happened to a named vehicle or driver, and tapping
 * it opens them — a list of problems that cannot be acted on from where it is
 * shown is a worry generator, not a tool.
 *
 * An empty list is a result and says so. Hiding the section when there is
 * nothing wrong would make its absence ambiguous: the reader could not tell
 * "nothing to report" from "not loaded".
 */

interface AttentionListProps {
  items: AttentionItem[];
  isLoading?: boolean;
}

export function AttentionList({ items, isLoading }: AttentionListProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const router = useRouter();

  // An empty list is an answer — "nothing needs attention" — so it must not be
  // shown until there is one.
  if (isLoading) return <RowsSkeleton count={3} />;

  if (items.length === 0) {
    return (
      <View className="flex-row items-center px-4 py-5">
        <Ionicons name="checkmark-circle" size={20} color={palette.success} />
        <Text className="ml-2.5 text-subhead text-surface-600 dark:text-surface-300">
          {t('insights.nothingNeedsAttention')}
        </Text>
      </View>
    );
  }

  return (
    <View>
      {items.map((item, index) => {
        const isCritical = item.tone === 'critical';

        return (
          <Pressable
            key={item.id}
            className={`min-h-[56px] flex-row items-center px-4 py-3 active:opacity-70 ${
              index === items.length - 1
                ? ''
                : 'border-b border-surface-200 dark:border-surface-750'
            }`}
            disabled={!item.href}
            onPress={() => {
              if (!item.href) return;
              haptics.selection();
              router.push(item.href);
            }}
            accessibilityRole={item.href ? 'button' : undefined}
            accessibilityLabel={`${item.title}, ${item.detail}`}
          >
            <GlyphTile
              icon={item.icon}
              tone={isCritical ? 'critical' : 'warning'}
              size="sm"
              className="mr-3"
            />

            <View className="flex-1">
              <Text
                className="text-subhead font-medium text-surface-900 dark:text-surface-100"
                numberOfLines={1}
              >
                {item.title}
              </Text>
              <Text
                className={`text-caption ${
                  isCritical
                    ? 'text-danger-600 dark:text-danger-400'
                    : 'text-surface-500 dark:text-surface-400'
                }`}
                numberOfLines={1}
              >
                {item.detail}
              </Text>
            </View>

            {item.href && <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />}
          </Pressable>
        );
      })}
    </View>
  );
}
