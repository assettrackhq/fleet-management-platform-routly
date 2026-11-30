import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, GlyphTile } from '@/components/ui';
import { useUnitFormatters } from '@/hooks';
import { formatDate, formatTime } from '@/lib/format';
import { Text, View } from '@/tw';
import type { FuelEventRow } from '@/types';

/**
 * A fill or a drain.
 *
 * The two are drawn as opposites — a green arrow down into the tank, a red one
 * out of it — because in a list of forty the direction is the only thing that
 * needs to survive being skimmed. Everything else is for after something has
 * caught the eye.
 */

interface FuelEventCardProps {
  event: FuelEventRow;
}

function FuelEventCardRow({ event }: FuelEventCardProps) {
  const { t } = useTranslation();
  const { formatVolume } = useUnitFormatters();
  const isDrain = event.type === 'FUEL_DRAIN';

  return (
    <Card className="mb-3">
      <View className="flex-row items-center">
        <GlyphTile
          icon={isDrain ? 'arrow-up-circle' : 'arrow-down-circle'}
          tone={isDrain ? 'critical' : 'success'}
          className="mr-3"
        />

        <View className="flex-1">
          <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
            {isDrain ? t('fuel.drain') : t('fuel.refuelled')}
          </Text>
          <Text className="text-footnote text-surface-500 dark:text-surface-400" numberOfLines={1}>
            {event.vehicleName}
            {event.driverName && ` · ${event.driverName}`}
          </Text>
        </View>

        <View className="items-end">
          {event.volume !== null && event.volume !== undefined && (
            <Text
              className={`text-callout font-semibold ${
                isDrain
                  ? 'text-danger-600 dark:text-danger-400'
                  : 'text-surface-900 dark:text-surface-100'
              }`}
            >
              {isDrain ? '−' : '+'}
              {formatVolume(Math.abs(event.volume))}
            </Text>
          )}
          <Text className="text-caption text-surface-500 dark:text-surface-400">
            {formatDate(event.timestamp)} · {formatTime(event.timestamp)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising. Without it a keystroke in a search field
 * re-renders every visible card, none of whose data changed.
 */
export const FuelEventCard = memo(FuelEventCardRow);
