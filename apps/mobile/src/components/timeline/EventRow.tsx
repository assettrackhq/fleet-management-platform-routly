import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { EVENT_ICONS } from '@/components/events';
import { GlyphTile, PressableCard } from '@/components/ui';
import { useUnitFormatters } from '@/hooks';
import { eventLabel, eventTone } from '@/lib/event';
import { eventMetrics, eventSpan } from '@/lib/eventDetail';
import { formatCoords, formatTime } from '@/lib/format';
import { vehicleCaption } from '@/lib/vehicle';
import { Text, View } from '@/tw';
import type { Event, Vehicle } from '@/types';

/**
 * One event on the timeline, told the way a trip is told.
 *
 * The feed's card gave an event a name, a relative time and one line of prose.
 * That answers "what happened lately"; it does not answer "what happened on
 * Tuesday", which is what somebody scrolling a period wants. Every event in
 * this system has a clock, a place and two or three measurements — the same
 * skeleton a trip has — so the row is built on that skeleton: when it ran,
 * between which points, and the figures underneath.
 *
 * Coordinates rather than addresses because that is what there is. Trips are
 * geocoded; the other nineteen event types are not, and a row that says
 * "Loading address…" forever is worse than a pair of numbers somebody can
 * paste into a map.
 *
 * The two dots are a filled one and a ring rather than green and red. Green
 * and red are this app's words for good and bad, and the end of a speeding
 * stretch is not worse than its start — it is just the other end of it.
 */

interface EventRowProps {
  event: Event;
  showVehicle?: boolean;
  vehicle?: Pick<Vehicle, 'name' | 'plateNumber'>;
}

function EventRowCard({ event, showVehicle = true, vehicle }: EventRowProps) {
  // Subscribed for the language, not for `t`: this row is memoised and its
  // words come from `lib/`, which reads the current language at call time.
  useTranslation();
  const { formatDistance, formatVolume, formatSpeed } = useUnitFormatters();

  const span = eventSpan(event);
  const metrics = eventMetrics(event, {
    distance: formatDistance,
    volume: formatVolume,
    speed: formatSpeed,
  });

  const when = span.endedAt
    ? `${formatTime(span.startedAt)} – ${formatTime(span.endedAt)}`
    : formatTime(span.startedAt);

  return (
    <PressableCard className="mb-3">
      <View className="flex-row items-start">
        <GlyphTile
          icon={EVENT_ICONS[event.type] ?? 'alert-circle'}
          tone={eventTone(event.type)}
          className="mr-3"
        />

        <View className="flex-1">
          <View className="mb-0.5 flex-row items-start justify-between">
            <Text className="flex-1 text-body font-semibold text-surface-900 dark:text-surface-100">
              {eventLabel(event.type)}
            </Text>
            <Text className="ml-2 text-caption tabular-nums text-surface-500 dark:text-surface-400">
              {when}
            </Text>
          </View>

          {showVehicle && vehicle && (
            <Text className="text-subhead text-surface-500 dark:text-surface-400">
              {vehicleCaption(vehicle)}
            </Text>
          )}
        </View>
      </View>

      {span.from && (
        <View className="mt-3">
          <View className="flex-row items-center">
            <View className="w-5 items-center">
              <View className="h-2.5 w-2.5 rounded-full bg-surface-500 dark:bg-surface-400" />
            </View>
            <Text
              className="flex-1 text-subhead tabular-nums text-surface-700 dark:text-surface-300"
              numberOfLines={1}
            >
              {formatCoords(span.from.lat, span.from.lon)}
            </Text>
          </View>

          {span.to && (
            <>
              <View className="w-5 items-center">
                <View className="my-0.5 h-4 w-0.5 bg-surface-300 dark:bg-surface-700" />
              </View>
              <View className="flex-row items-center">
                <View className="w-5 items-center">
                  <View className="h-2.5 w-2.5 rounded-full border-2 border-surface-500 dark:border-surface-400" />
                </View>
                <Text
                  className="flex-1 text-subhead tabular-nums text-surface-700 dark:text-surface-300"
                  numberOfLines={1}
                >
                  {formatCoords(span.to.lat, span.to.lon)}
                </Text>
              </View>
            </>
          )}
        </View>
      )}

      {metrics.length > 0 && (
        <View className="mt-3 flex-row flex-wrap border-t border-surface-200 pt-2.5 dark:border-surface-750">
          {metrics.map((metric, index) => (
            <View key={metric.key} className="flex-row">
              {index > 0 && (
                <Text className="px-1.5 text-footnote text-surface-400 dark:text-surface-600">
                  ·
                </Text>
              )}
              <Text className="text-footnote text-surface-500 dark:text-surface-400">
                {metric.label}{' '}
                <Text className="font-semibold tabular-nums text-surface-700 dark:text-surface-300">
                  {metric.value}
                </Text>
              </Text>
            </View>
          ))}
        </View>
      )}
    </PressableCard>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising.
 */
export const EventRow = memo(EventRowCard);
