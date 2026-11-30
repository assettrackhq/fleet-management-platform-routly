import Ionicons from '@expo/vector-icons/Ionicons';
import { usePalette } from '@/design/usePalette';
import { useUnitFormatters } from '@/hooks';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import type { FuelOverviewRow } from '@/types';

/**
 * One vehicle's fuel over the period.
 *
 * Consumption alone ranks the big trucks to the top every time, which says
 * nothing; the litres per hundred kilometres beside it is the figure that
 * actually separates a thirsty vehicle from a busy one. A drain is called out
 * in red because it is the one line here that means somebody should do
 * something.
 */

interface FuelVehicleRowProps {
  row: FuelOverviewRow;
  onPress?: () => void;
  isLast?: boolean;
}

export function FuelVehicleRow({ row, onPress, isLast }: FuelVehicleRowProps) {
  const palette = usePalette();
  const { formatVolume, formatDistance } = useUnitFormatters();
  const drains = row.drainCount + row.suddenDrainCount;

  return (
    <Pressable
      onPress={
        onPress &&
        (() => {
          haptics.selection();
          onPress();
        })
      }
      className="active:bg-surface-100 dark:active:bg-surface-800"
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${row.groupLabel}, ${formatVolume(row.fuelConsumed)}`}
    >
      <View
        className={`min-h-[56px] flex-row items-center px-4 py-3 ${
          isLast ? '' : 'border-b border-surface-200 dark:border-surface-750'
        }`}
      >
        <View className="flex-1 pr-3">
          <Text className="text-body text-surface-900 dark:text-surface-100" numberOfLines={1}>
            {row.groupLabel}
          </Text>
          <View className="mt-0.5 flex-row items-center">
            <Text className="text-footnote text-surface-500 dark:text-surface-400">
              {formatDistance(row.distance)}
              {row.lPer100Km !== null && ` · ${row.lPer100Km.toFixed(1)} L/100km`}
            </Text>
            {drains > 0 && (
              <View className="ml-2 flex-row items-center">
                <Ionicons name="alert-circle" size={12} color={palette.danger} />
                <Text className="ml-1 text-footnote font-medium text-danger-600 dark:text-danger-400">
                  {drains}
                </Text>
              </View>
            )}
          </View>
        </View>

        <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
          {formatVolume(row.fuelConsumed)}
        </Text>
        {onPress && (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={palette.textFaint}
            style={{ marginLeft: 6 }}
          />
        )}
      </View>
    </Pressable>
  );
}
