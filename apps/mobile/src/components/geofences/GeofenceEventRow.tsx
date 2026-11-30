import type Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { GlyphTile } from '@/components/ui';
import { formatDate, formatTime } from '@/lib/format';
import { Text, View } from '@/tw';
import { GEOFENCE_EVENT_KEYS, type GeofenceEvent } from '@/types';

/**
 * One crossing of a zone's edge.
 *
 * Read from the vehicle's side — "Truck 4 entered" rather than "ENTER" — and
 * the arrow points the way the vehicle went, so the direction survives a skim
 * without the words being read at all. Speeding inside a zone is the one entry
 * here that is a problem rather than a movement, and it is coloured as one.
 */

const ICONS: Record<GeofenceEvent['eventType'], keyof typeof Ionicons.glyphMap> = {
  ENTER: 'enter-outline',
  EXIT: 'exit-outline',
  DWELL_MIN_ALERT: 'timer-outline',
  DWELL_MAX_ALERT: 'timer-outline',
  SPEEDING_IN_ZONE: 'speedometer-outline',
};

interface GeofenceEventRowProps {
  event: GeofenceEvent;
  isLast?: boolean;
}

export function GeofenceEventRow({ event, isLast }: GeofenceEventRowProps) {
  const { t } = useTranslation();
  const isProblem = event.eventType === 'SPEEDING_IN_ZONE' || event.eventType === 'DWELL_MAX_ALERT';

  return (
    <View
      className={`min-h-[56px] flex-row items-center px-4 py-3 ${
        isLast ? '' : 'border-b border-surface-200 dark:border-surface-750'
      }`}
    >
      <GlyphTile
        icon={ICONS[event.eventType]}
        tone={isProblem ? 'critical' : 'neutral'}
        size="md"
        className="mr-3"
      />

      <View className="flex-1 pr-2">
        <Text className="text-body text-surface-900 dark:text-surface-100" numberOfLines={1}>
          {event.vehicle.name}
        </Text>
        <Text
          className={`text-footnote ${
            isProblem
              ? 'text-danger-600 dark:text-danger-400'
              : 'text-surface-500 dark:text-surface-400'
          }`}
        >
          {t(GEOFENCE_EVENT_KEYS[event.eventType])}
          {event.eventType === 'SPEEDING_IN_ZONE' &&
            event.speed !== null &&
            ` ${t('zone.events.atSpeed', { speed: Math.round(event.speed) })}`}
        </Text>
      </View>

      <Text className="text-caption text-surface-500 dark:text-surface-400">
        {formatDate(event.timestamp)}
        {'\n'}
        {formatTime(event.timestamp)}
      </Text>
    </View>
  );
}
