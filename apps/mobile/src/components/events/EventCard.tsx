import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { GlyphTile, PressableCard } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { describeEvent, eventLabel, eventTone } from '@/lib/event';
import { formatRelativeTime } from '@/lib/format';
import { vehicleCaption } from '@/lib/vehicle';
import { Text, View } from '@/tw';
import type { Event, Vehicle } from '@/types';
import { EVENT_ICONS } from './icons';

/**
 * One event in the feed.
 *
 * The glyphs are in `icons.ts`, shared with the timeline's row.
 */

interface EventCardProps {
  event: Event;
  onPress?: () => void;
  showVehicle?: boolean;
  vehicle?: Pick<Vehicle, 'name' | 'plateNumber'>;
}

/**
 * `useTranslation` is here for the subscription, not for `t`: this row is
 * memoised and its words come from `lib/`, which reads the current language at
 * call time. Without a subscription it keeps whatever language it first
 * rendered in when the stored choice arrives a moment later.
 */
function EventCardRow({ event, onPress, showVehicle = true, vehicle }: EventCardProps) {
  const palette = usePalette();
  useTranslation();
  const tone = eventTone(event.type);
  const detail = describeEvent(event);

  return (
    <PressableCard onPress={onPress} className="mb-3">
      <View className="flex-row items-start">
        <GlyphTile icon={EVENT_ICONS[event.type] ?? 'alert-circle'} tone={tone} className="mr-3" />

        <View className="flex-1">
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-body font-medium text-surface-900 dark:text-surface-100 flex-1">
              {eventLabel(event.type)}
            </Text>
            <Text className="text-caption text-surface-500 dark:text-surface-400 ml-2">
              {formatRelativeTime(event.timestamp)}
            </Text>
          </View>

          {detail && (
            <Text className="text-subhead text-surface-600 dark:text-surface-400" numberOfLines={2}>
              {detail}
            </Text>
          )}

          {showVehicle && vehicle && (
            <View className="flex-row items-center mt-1">
              <Ionicons
                name="car-outline"
                size={12}
                color={palette.textSecondary}
                style={{ marginRight: 4 }}
              />
              <Text className="text-caption text-surface-500 dark:text-surface-400">
                {vehicleCaption(vehicle)}
              </Text>
            </View>
          )}
        </View>
      </View>
    </PressableCard>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising. Without it a keystroke in a search field
 * re-renders every visible card, none of whose data changed.
 */
export const EventCard = memo(EventCardRow);
